
import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { createUser, verifyPassword } from '../src/models/users.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

const password = 'TestPassword123';

const testAccounts = [
    {
        displayName: 'Test Customer',
        username: 'testcustomer',
        email: 'customer@example.com'
    },
    {
        displayName: 'Another Customer',
        username: 'anothercustomer',
        email: 'another@example.com'
    },
    {
        displayName: 'Test Admin',
        username: 'testadmin',
        email: 'admin@example.com'
    }
];

let customer;
let anotherCustomer;
let admin;
let customerAgent;
let adminAgent;

const createTestUser = async (details) => {
    return createUser({
        displayName: details.displayName,
        username: details.username,
        email: details.email,
        password
    });
};

const login = async (email) => {
    const agent = request.agent(app);

    const response = await agent
        .post('/login')
        .send({ email, password });

    expect(response.status).toBe(302);

    return agent;
};

beforeEach(async () => {
    // Remove previous test accounts to prevent duplicate-key conflicts.
    await User.deleteMany({
        $or: [
            { email: { $in: testAccounts.map((account) => account.email) } },
            { username: { $in: testAccounts.map((account) => account.username) } }
        ]
    });

    // Remove pagination test users created by previous tests.
    await User.deleteMany({
        username: /^paginationuser\d{2}$/
    });

    customer = await createTestUser(testAccounts[0]);
    anotherCustomer = await createTestUser(testAccounts[1]);
    admin = await createTestUser(testAccounts[2]);

    const adminRole = await Role.findOne({ name: 'admin' });

    expect(adminRole).not.toBeNull();

    await User.findByIdAndUpdate(admin._id, {
        role: adminRole._id
    });

    customerAgent = await login('customer@example.com');
    adminAgent = await login('admin@example.com');
});

describe('User registration', () => {
    test('creates a user and redirects to login', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                displayName: 'New User',
                username: 'newuser',
                email: 'newuser@example.com',
                password: 'NewPassword123'
            });

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');

        const createdUser = await User.findOne({
            email: 'newuser@example.com'
        }).populate('role');

        expect(createdUser).not.toBeNull();
        expect(createdUser.displayName).toBe('New User');
        expect(createdUser.username).toBe('newuser');
        expect(createdUser.role.name).toBe('customer');
        expect(createdUser.passwordHash).not.toBe('NewPassword123');

        expect(
            await verifyPassword('NewPassword123', createdUser.passwordHash)
        ).toBe(true);
    });

    test('rejects registration when required fields are missing', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                displayName: 'New User',
                username: '',
                email: 'newuser@example.com',
                password: 'NewPassword123'
            });

        expect(response.status).toBe(400);
        expect(response.text).toContain(
            'Display name, username, email, and password are required.'
        );

        const createdUser = await User.findOne({
            email: 'newuser@example.com'
        });

        expect(createdUser).toBeNull();
    });

    test('rejects passwords shorter than 8 characters', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                displayName: 'New User',
                username: 'newuser',
                email: 'newuser@example.com',
                password: 'short'
            });

        expect(response.status).toBe(400);
        expect(response.text).toContain(
            'Password must contain at least 8 characters.'
        );

        const createdUser = await User.findOne({
            email: 'newuser@example.com'
        });

        expect(createdUser).toBeNull();
    });

    test('rejects registration with an existing email', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                displayName: 'New User',
                username: 'differentuser',
                email: 'customer@example.com',
                password: 'NewPassword123'
            });

        expect(response.status).toBe(409);
        expect(response.text).toContain(
            'That username or email address is already registered.'
        );
    });

    test('rejects registration with an existing username', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                displayName: 'New User',
                username: 'testcustomer',
                email: 'different@example.com',
                password: 'NewPassword123'
            });

        expect(response.status).toBe(409);
        expect(response.text).toContain(
            'That username or email address is already registered.'
        );
    });
});

describe('User Admin page', () => {
    test('redirects signed-out visitors to login', async () => {
        const response = await request(app).get('/users-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('allows authenticated customers to access the page', async () => {
        const response = await customerAgent.get('/users-admin');

        expect(response.status).toBe(200);
        expect(response.text).toContain('Manage Users');
    });

    test('allows authenticated admins to access the page', async () => {
        const response = await adminAgent.get('/users-admin');

        expect(response.status).toBe(200);
        expect(response.text).toContain('Manage Users');
    });
});

describe('User API authentication', () => {
    test('rejects signed-out requests', async () => {
        const response = await request(app).get('/api/users');

        expect(response.status).toBe(401);
    });

    test('returns users and currentUser for customers', async () => {
        const response = await customerAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('users');
        expect(response.body).toHaveProperty('currentUser');
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].email).toBe('customer@example.com');
        expect(response.body.currentUser.role).toBe('customer');
        expect(response.body).not.toHaveProperty('passwordHash');
        expect(response.body.users[0]).not.toHaveProperty('passwordHash');
    });

    test('allows admins to view all accounts', async () => {
        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('users');
        expect(response.body).toHaveProperty('currentUser');
        expect(response.body.users).toHaveLength(3);
        expect(response.body.currentUser.role).toBe('admin');

        response.body.users.forEach((user) => {
            expect(user).not.toHaveProperty('passwordHash');
        });
    });

    test('allows customers to retrieve their own account by ID', async () => {
        const response = await customerAgent.get(
            `/api/users/${customer._id}`
        );

        expect(response.status).toBe(200);
        expect(response.body.email).toBe('customer@example.com');
        expect(response.body.username).toBe('testcustomer');
        expect(response.body.role.name).toBe('customer');
        expect(response.body).not.toHaveProperty('passwordHash');
    });

    test('allows admins to retrieve another user account by ID', async () => {
        const response = await adminAgent.get(
            `/api/users/${anotherCustomer._id}`
        );

        expect(response.status).toBe(200);
        expect(response.body.email).toBe('another@example.com');
        expect(response.body.username).toBe('anothercustomer');
        expect(response.body.role.name).toBe('customer');
        expect(response.body).not.toHaveProperty('passwordHash');
    });

    test('returns pagination metadata for the default page', async () => {
        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(3);

        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 3,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
            sortBy: 'username',
            sortOrder: 'asc'
        });
    });

    test('returns the requested page with the correct pagination metadata', async () => {
        await User.insertMany(
            Array.from({ length: 10 }, (_, index) => ({
                displayName: `Pagination User ${index}`,
                username: `paginationuser${String(index).padStart(2, '0')}`,
                email: `paginationuser${index}@example.com`,
                passwordHash: 'test-hash',
                role: customer.role
            }))
        );

        const firstPage = await adminAgent.get('/api/users?page=1&limit=10');
        const secondPage = await adminAgent.get('/api/users?page=2&limit=10');

        expect(firstPage.status).toBe(200);
        expect(secondPage.status).toBe(200);

        expect(firstPage.body.users).toHaveLength(10);
        expect(secondPage.body.users).toHaveLength(3);

        expect(firstPage.body.pagination.hasNextPage).toBe(true);
        expect(firstPage.body.pagination.hasPreviousPage).toBe(false);

        expect(secondPage.body.pagination).toMatchObject({
            currentPage: 2,
            pageSize: 10,
            totalItems: 13,
            totalPages: 2,
            hasNextPage: false,
            hasPreviousPage: true
        });

        const allUsernames = [
            ...firstPage.body.users,
            ...secondPage.body.users
        ].map((user) => user.username);

        expect(allUsernames).toEqual(
            [...allUsernames].sort((a, b) => a.localeCompare(b))
        );
    });

    test.each([
        ['page=0', 'page=0'],
        ['page=two', 'page=two'],
        ['limit=0', 'limit=0'],
        ['limit=51', 'limit=51'],
        ['limit=1.5', 'limit=1.5']
    ])('rejects invalid pagination parameters: %s', async (_, query) => {
        const response = await adminAgent.get(`/api/users?${query}`);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    // Keyword search tests.

    test('searches users by display name', async () => {
        const response = await adminAgent.get(
            '/api/users?search=TEST%20CUSTOMER'
        );

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].displayName).toBe('Test Customer');
        expect(response.body.filters.search).toBe('TEST CUSTOMER');
    });

    test('searches users by username', async () => {
        const response = await adminAgent.get(
            '/api/users?search=anothercustomer'
        );

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].username).toBe('anothercustomer');
    });

    test('searches users by email', async () => {
        const response = await adminAgent.get(
            '/api/users?search=admin@example.com'
        );

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].email).toBe('admin@example.com');
    });

    // Role filter tests.

    test('filters users by customer role', async () => {
        const response = await adminAgent.get('/api/users?role=customer');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(2);
        expect(response.body.pagination.totalItems).toBe(2);
        expect(response.body.filters.role).toBe('customer');

        response.body.users.forEach((user) => {
            expect(user.role.name).toBe('customer');
        });
    });

    test('filters users by admin role', async () => {
        const response = await adminAgent.get('/api/users?role=admin');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].role.name).toBe('admin');
        expect(response.body.filters.role).toBe('admin');
    });

    // Combined search and filter tests.

    test('combines keyword search and role filtering', async () => {
        const response = await adminAgent.get(
            '/api/users?search=customer&role=customer'
        );

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(2);
        expect(response.body.pagination.totalItems).toBe(2);

        response.body.users.forEach((user) => {
            expect(user.role.name).toBe('customer');
        });
    });

    test('paginates filtered search results correctly', async () => {
        await User.insertMany(
            Array.from({ length: 10 }, (_, index) => ({
                displayName: `Search Pagination User ${index}`,
                username: `paginationuser${String(index).padStart(2, '0')}`,
                email: `paginationuser${index}@example.com`,
                passwordHash: 'test-hash',
                role: customer.role
            }))
        );

        const firstPage = await adminAgent.get(
            '/api/users?search=Search%20Pagination&role=customer&page=1&limit=5'
        );

        const secondPage = await adminAgent.get(
            '/api/users?search=Search%20Pagination&role=customer&page=2&limit=5'
        );

        expect(firstPage.status).toBe(200);
        expect(secondPage.status).toBe(200);

        expect(firstPage.body.users).toHaveLength(5);
        expect(secondPage.body.users).toHaveLength(5);

        expect(firstPage.body.pagination).toMatchObject({
            currentPage: 1,
            pageSize: 5,
            totalItems: 10,
            totalPages: 2,
            hasNextPage: true,
            hasPreviousPage: false
        });

        expect(secondPage.body.pagination).toMatchObject({
            currentPage: 2,
            pageSize: 5,
            totalItems: 10,
            totalPages: 2,
            hasNextPage: false,
            hasPreviousPage: true
        });
    });

    // Search and filter validation tests.

    test('rejects an invalid role filter', async () => {
        const response = await adminAgent.get('/api/users?role=superadmin');

        expect(response.status).toBe(400);
        expect(response.body.error).toBe(
            'Role must be either customer or admin'
        );
    });

    test('rejects search values longer than 100 characters', async () => {
        const search = 'a'.repeat(101);

        const response = await adminAgent.get(
            `/api/users?search=${search}`
        );

        expect(response.status).toBe(400);
        expect(response.body.error).toBe(
            'Search cannot exceed 100 characters'
        );
    });

    test('rejects non-string search parameters', async () => {
        const response = await adminAgent.get(
            '/api/users?search=customer&search=admin'
        );

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Search must be a string');
    });

    test('does not interpret search input as a regular expression', async () => {
        const response = await adminAgent.get('/api/users?search=%5B');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(0);
        expect(response.body.pagination.totalItems).toBe(0);
    });

    test('returns empty results and correct metadata when search has no matches', async () => {
        const search = 'NoSuchUser999';

        const response = await adminAgent.get(
            `/api/users?search=${search}`
        );

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([]);

        expect(response.body.pagination).toMatchObject({
            currentPage: 1,
            pageSize: 10,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false
        });

        expect(response.body.filters).toMatchObject({
            role: null,
            search
        });
    });
});

describe('User account permissions', () => {
    test('prevents customers from viewing another account', async () => {
        const response = await customerAgent.get(
            `/api/users/${anotherCustomer._id}`
        );

        expect(response.status).toBe(403);
    });

    test('allows customers to update their own account', async () => {
        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({ displayName: 'Updated Customer' });

        expect(response.status).toBe(200);
        expect(response.body.user.displayName).toBe('Updated Customer');
    });

    test('prevents customers from updating another account', async () => {
        const response = await customerAgent
            .put(`/api/users/${anotherCustomer._id}`)
            .send({ displayName: 'Unauthorized Update' });

        expect(response.status).toBe(403);
    });

    test('prevents customers from changing their own role', async () => {
        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({ role: 'admin' });

        expect(response.status).toBe(400);

        const updatedCustomer = await User.findById(customer._id)
            .populate('role');

        expect(updatedCustomer.role.name).toBe('customer');
    });

    test('prevents customers from changing their password hash', async () => {
        const originalCustomer = await User.findById(customer._id);
        const originalPasswordHash = originalCustomer.passwordHash;

        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({ passwordHash: 'fake-password-hash' });

        expect(response.status).toBe(400);

        const updatedCustomer = await User.findById(customer._id);

        expect(updatedCustomer.passwordHash).toBe(originalPasswordHash);
    });

    test('rejects unauthorized fields even when valid fields are included', async () => {
        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({
                displayName: 'Updated Customer',
                role: 'admin'
            });

        expect(response.status).toBe(400);

        const updatedCustomer = await User.findById(customer._id)
            .populate('role');

        expect(updatedCustomer.displayName).toBe('Test Customer');
        expect(updatedCustomer.role.name).toBe('customer');
    });

    test('rejects invalid email addresses', async () => {
        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({ email: 'not-an-email' });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe(
            'Please provide a valid email address'
        );
    });

    test('allows customers to update their email with a valid address', async () => {
        const response = await customerAgent
            .put(`/api/users/${customer._id}`)
            .send({ email: 'updated@example.com' });

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('updated@example.com');
    });

    test('allows admins to update another account', async () => {
        const response = await adminAgent
            .put(`/api/users/${customer._id}`)
            .send({ displayName: 'Admin Updated Customer' });

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('message');
        expect(response.body).toHaveProperty('user');
        expect(response.body.user.displayName).toBe(
            'Admin Updated Customer'
        );
    });

    test('returns 409 when an email is already in use', async () => {
        const response = await adminAgent
            .put(`/api/users/${customer._id}`)
            .send({ email: anotherCustomer.email });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe(
            'Username or email already exists'
        );
    });

    test('returns 409 when a username is already in use', async () => {
        const response = await adminAgent
            .put(`/api/users/${customer._id}`)
            .send({ username: anotherCustomer.username });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe(
            'Username or email already exists'
        );
    });

    test('prevents customers from deleting another account', async () => {
        const response = await customerAgent.delete(
            `/api/users/${anotherCustomer._id}`
        );

        expect(response.status).toBe(403);
    });

    test('allows admins to delete another account', async () => {
        const response = await adminAgent.delete(
            `/api/users/${anotherCustomer._id}`
        );

        expect(response.status).toBe(200);

        const deletedUser = await User.findById(anotherCustomer._id);

        expect(deletedUser).toBeNull();
    });

    test('invalidates another user session when an admin deletes their account', async () => {
        const anotherCustomerAgent = await login('another@example.com');

        const beforeDeletion = await anotherCustomerAgent.get('/api/users');
        expect(beforeDeletion.status).toBe(200);

        const deleteResponse = await adminAgent.delete(
            `/api/users/${anotherCustomer._id}`
        );

        expect(deleteResponse.status).toBe(200);

        const deletedUser = await User.findById(anotherCustomer._id);
        expect(deletedUser).toBeNull();

        const subsequentResponse = await anotherCustomerAgent.get('/api/users');

        expect(subsequentResponse.status).toBe(401);
        expect(subsequentResponse.body.message).toBe(
            'Authentication required'
        );
    });

    test('allows customers to delete their own account and destroys their session', async () => {
        const response = await customerAgent.delete(
            `/api/users/${customer._id}`
        );

        expect(response.status).toBe(200);
        expect(response.body.message).toBe(
            'Account deleted successfully'
        );

        const deletedUser = await User.findById(customer._id);
        expect(deletedUser).toBeNull();

        const subsequentResponse = await customerAgent.get('/api/users');

        expect(subsequentResponse.status).toBe(401);
    });
});

describe('User API ID validation', () => {
    test('returns 400 for an invalid user ID', async () => {
        const response = await adminAgent.get('/api/users/invalid-id');

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Invalid user ID');
    });

    test('returns 404 for a nonexistent user ID', async () => {
        const nonexistentId = new mongoose.Types.ObjectId().toString();

        const response = await adminAgent.get(
            `/api/users/${nonexistentId}`
        );

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found');
    });

    test('returns 400 when updating with an invalid user ID', async () => {
        const response = await adminAgent
            .put('/api/users/invalid-id')
            .send({ displayName: 'Updated Name' });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Invalid user ID');
    });

    test('returns 404 when updating a nonexistent user', async () => {
        const nonexistentId = new mongoose.Types.ObjectId().toString();

        const response = await adminAgent
            .put(`/api/users/${nonexistentId}`)
            .send({ displayName: 'Updated Name' });

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found');
    });

    test('returns 400 when deleting with an invalid user ID', async () => {
        const response = await adminAgent.delete('/api/users/invalid-id');

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Invalid user ID');
    });

    test('returns 404 when deleting a nonexistent user', async () => {
        const nonexistentId = new mongoose.Types.ObjectId().toString();

        const response = await adminAgent.delete(
            `/api/users/${nonexistentId}`
        );

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found');
    });
});
