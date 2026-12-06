
import mongoose from 'mongoose';
import Role from '../models/schemas/roles.js';

import {
    getPaginatedUsers as findPaginatedUsers,
    getUserById as findUserById,
    updateUser as updateUserRecord,
    deleteUser as deleteUserRecord
} from '../models/users.js';

const canManageUser = (req, userId) => {
    return req.user.role === 'admin' || req.user.id === userId;
};

// GET /api/users
export async function getAllUsers(req, res) {
    try {
        const currentUser = {
            id: req.user.id,
            role: req.user.role
        };

        const {
            page: pageParam,
            limit: limitParam,
            sortBy: sortByParam,
            sortOrder: sortOrderParam,
            role: roleParam,
            search: searchParam
        } = req.query;

        // Validate pagination parameters.
        const isValidPositiveInteger = (value) => {
            return (
                typeof value === 'string' &&
                /^\d+$/.test(value) &&
                Number.isSafeInteger(Number(value)) &&
                Number(value) > 0
            );
        };

        if (
            pageParam !== undefined &&
            !isValidPositiveInteger(pageParam)
        ) {
            return res.status(400).json({
                error: 'Page must be a positive integer'
            });
        }

        if (
            limitParam !== undefined &&
            !isValidPositiveInteger(limitParam)
        ) {
            return res.status(400).json({
                error: 'Limit must be a positive integer'
            });
        }

        const page = pageParam === undefined ? 1 : Number(pageParam);
        const limit = limitParam === undefined ? 10 : Number(limitParam);

        if (limit > 50) {
            return res.status(400).json({
                error: 'Limit cannot exceed 50'
            });
        }

        // Validate sorting parameters.
        const allowedSortFields = [
            'username',
            'displayName',
            'email',
            'createdAt'
        ];

        const sortBy = sortByParam === undefined
            ? 'username'
            : sortByParam;

        const sortOrder = sortOrderParam === undefined
            ? 'asc'
            : sortOrderParam;

        if (
            typeof sortBy !== 'string' ||
            !allowedSortFields.includes(sortBy)
        ) {
            return res.status(400).json({
                error: `Sort field must be one of: ${allowedSortFields.join(', ')}`
            });
        }

        if (
            typeof sortOrder !== 'string' ||
            !['asc', 'desc'].includes(sortOrder)
        ) {
            return res.status(400).json({
                error: 'Sort order must be either asc or desc'
            });
        }

        // Validate role filter.
        let roleFilter = null;

        if (roleParam !== undefined) {
            if (typeof roleParam !== 'string') {
                return res.status(400).json({
                    error: 'Role must be either customer or admin'
                });
            }

            roleFilter = roleParam.trim().toLowerCase();

            if (!['customer', 'admin'].includes(roleFilter)) {
                return res.status(400).json({
                    error: 'Role must be either customer or admin'
                });
            }
        }

        // Validate keyword search.
        if (
            searchParam !== undefined &&
            typeof searchParam !== 'string'
        ) {
            return res.status(400).json({
                error: 'Search must be a string'
            });
        }

        const search = searchParam === undefined
            ? ''
            : searchParam.trim();

        if (search.length > 100) {
            return res.status(400).json({
                error: 'Search cannot exceed 100 characters'
            });
        }

        // Admins can view, search, filter, and paginate all users.
        if (req.user.role === 'admin') {
            const userFilter = {};

            // Resolve role name to its MongoDB ObjectId.
            if (roleFilter) {
                const roleDocument = await Role.findOne({
                    name: roleFilter
                });

                if (!roleDocument) {
                    return res.status(200).json({
                        users: [],
                        currentUser,
                        pagination: {
                            currentPage: page,
                            pageSize: limit,
                            totalItems: 0,
                            totalPages: 0,
                            hasNextPage: false,
                            hasPreviousPage: false,
                            sortBy,
                            sortOrder
                        },
                        filters: {
                            role: roleFilter,
                            search
                        }
                    });
                }

                userFilter.role = roleDocument._id;
            }

            // Search display name, username, and email.
            if (search) {
                const escapedSearch = search.replace(
                    /[.*+?^${}()|[\]\\]/g,
                    '\\$&'
                );

                const searchRegex = new RegExp(escapedSearch, 'i');

                userFilter.$or = [
                    { displayName: searchRegex },
                    { username: searchRegex },
                    { email: searchRegex }
                ];
            }

            const { users, totalItems } = await findPaginatedUsers({
                page,
                limit,
                sortBy,
                sortOrder,
                filter: userFilter
            });

            const totalPages = Math.ceil(totalItems / limit);

            return res.status(200).json({
                users,
                currentUser,
                pagination: {
                    currentPage: page,
                    pageSize: limit,
                    totalItems,
                    totalPages,
                    hasNextPage: page < totalPages,
                    hasPreviousPage: page > 1 && totalPages > 0,
                    sortBy,
                    sortOrder
                },
                filters: {
                    role: roleFilter,
                    search
                }
            });
        }

        // Customers can only see their own account.
        const user = await findUserById(req.user.id);

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        return res.status(200).json({
            users: [user],
            currentUser
        });
    } catch (error) {
        console.error('Error fetching users:', error);

        return res.status(500).json({
            error: 'Failed to fetch users'
        });
    }
}

// GET /api/users/:id
export async function getUserById(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid user ID'
            });
        }

        if (!canManageUser(req, id)) {
            return res.status(403).json({
                error: 'Forbidden'
            });
        }

        const user = await findUserById(id);

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        return res.status(200).json(user);
    } catch (error) {
        console.error('Error fetching user:', error);

        return res.status(500).json({
            error: 'Failed to fetch user'
        });
    }
}

// PUT /api/users/:id
export async function updateUser(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid user ID'
            });
        }

        if (!canManageUser(req, id)) {
            return res.status(403).json({
                error: 'Forbidden'
            });
        }

        const body = req.body || {};
        const allowedFields = ['displayName', 'username', 'email'];
        const updates = {};

        // Reject fields that users are not allowed to update.
        const unexpectedFields = Object.keys(body).filter(
            (field) => !allowedFields.includes(field)
        );

        if (unexpectedFields.length > 0) {
            return res.status(400).json({
                error: `Fields cannot be updated: ${unexpectedFields.join(', ')}`
            });
        }

        for (const field of allowedFields) {
            if (Object.hasOwn(body, field)) {
                if (
                    typeof body[field] !== 'string' ||
                    !body[field].trim()
                ) {
                    return res.status(400).json({
                        error: `${field} must be a non-empty string`
                    });
                }

                updates[field] = body[field].trim();
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'At least one valid field is required'
            });
        }

        // Validate email format.
        if (updates.email) {
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailPattern.test(updates.email)) {
                return res.status(400).json({
                    error: 'Please provide a valid email address'
                });
            }

            updates.email = updates.email.toLowerCase();
        }

        if (updates.username) {
            updates.username = updates.username.toLowerCase();
        }

        const existingUser = await findUserById(id);

        if (!existingUser) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        const updatedUser = await updateUserRecord(id, updates);

        if (!updatedUser) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        // Keep the current user's session details in sync.
        if (req.user.id === id) {
            req.session.user = {
                ...req.session.user,
                displayName: updatedUser.displayName,
                username: updatedUser.username,
                email: updatedUser.email
            };
        }

        return res.status(200).json({
            message: 'User updated successfully',
            user: updatedUser
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                error: 'Username or email already exists'
            });
        }

        console.error('Error updating user:', error);

        return res.status(500).json({
            error: 'Failed to update user'
        });
    }
}

// DELETE /api/users/:id
export async function deleteUser(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid user ID'
            });
        }

        if (!canManageUser(req, id)) {
            return res.status(403).json({
                error: 'Forbidden'
            });
        }

        const deletedUser = await deleteUserRecord(id);

        if (!deletedUser) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        // Destroy the session when users delete their own accounts.
        if (req.user.id === id) {
            return req.session.destroy((error) => {
                if (error) {
                    console.error('Error destroying session:', error);

                    return res.status(500).json({
                        error: 'Account deleted, but session cleanup failed'
                    });
                }

                res.clearCookie('connect.sid');

                return res.status(200).json({
                    message: 'Account deleted successfully'
                });
            });
        }

        return res.status(200).json({
            message: 'User deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting user:', error);

        return res.status(500).json({
            error: 'Failed to delete user'
        });
    }
}

// GET /users-admin
export function usersAdminPage(req, res) {
    return res.render('auth/users-admin', {
        title: 'Manage Users'
    });
}
