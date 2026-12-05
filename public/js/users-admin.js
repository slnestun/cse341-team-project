
document.addEventListener('DOMContentLoaded', () => {
    const usersContainer = document.getElementById('users-container');
    const loadingMessage = document.getElementById('users-loading');
    const messageContainer = document.getElementById('users-message');

    const paginationContainer = document.getElementById('users-pagination');
    const previousButton = document.getElementById('users-previous');
    const nextButton = document.getElementById('users-next');
    const pageInfo = document.getElementById('users-page-info');

    const searchInput = document.getElementById('users-search');
    const roleFilter = document.getElementById('users-role-filter');

    if (!usersContainer) return;

    let currentUser = null;
    let currentPage = 1;
    const pageSize = 10;
    let pagination = null;
    let searchTimeout = null;
    let activeRequest = null;

    const showMessage = (message, type = 'info') => {
        if (!messageContainer) return;

        messageContainer.textContent = message;
        messageContainer.className = type;
    };

    const createElement = (tag, text, className = '') => {
        const element = document.createElement(tag);
        element.textContent = text ?? '';

        if (className) {
            element.className = className;
        }

        return element;
    };

    const getErrorMessage = (data, fallback) => {
        return data?.error || data?.message || fallback;
    };

    const updatePaginationControls = () => {
        if (!paginationContainer || !pagination) {
            if (paginationContainer) {
                paginationContainer.hidden = true;
            }
            return;
        }

        paginationContainer.hidden = pagination.totalItems === 0;

        if (pageInfo) {
            pageInfo.textContent =
                `Page ${pagination.currentPage} of ${pagination.totalPages}`;
        }

        if (previousButton) {
            previousButton.disabled = !pagination.hasPreviousPage;
        }

        if (nextButton) {
            nextButton.disabled = !pagination.hasNextPage;
        }
    };

    const loadUsers = async () => {
        if (activeRequest) {
            activeRequest.abort();
        }

        const controller = new AbortController();
        activeRequest = controller;

        if (loadingMessage) {
            loadingMessage.hidden = false;
        }

        usersContainer.replaceChildren();

        if (paginationContainer) {
            paginationContainer.hidden = true;
        }

        try {
            const query = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize)
            });

            const search = searchInput?.value.trim() || '';
            const role = roleFilter?.value || '';

            if (search) {
                query.set('search', search);
            }

            if (role) {
                query.set('role', role);
            }

            const response = await fetch(`/api/users?${query}`, {
                signal: controller.signal
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(data, 'Unable to load user accounts.')
                );
            }

            // Ignore responses from requests that are no longer active.
            if (activeRequest !== controller) return;

            currentUser = data.currentUser || null;
            pagination = data.pagination || null;

            // If deletion leaves the current page out of range,
            // move back to the last available page.
            if (
                pagination &&
                pagination.totalPages > 0 &&
                currentPage > pagination.totalPages
            ) {
                currentPage = pagination.totalPages;
                await loadUsers();
                return;
            }

            if (loadingMessage) {
                loadingMessage.hidden = true;
            }

            if (!Array.isArray(data.users) || data.users.length === 0) {
                showMessage('No user accounts found.');
                updatePaginationControls();
                return;
            }

            showMessage('');
            renderUsers(data.users);
            updatePaginationControls();
        } catch (error) {
            if (error.name === 'AbortError') return;

            if (activeRequest !== controller) return;

            if (loadingMessage) {
                loadingMessage.hidden = true;
            }

            if (paginationContainer) {
                paginationContainer.hidden = true;
            }

            showMessage(error.message, 'error');
        } finally {
            if (activeRequest === controller) {
                activeRequest = null;
            }
        }
    };

    const renderUsers = (users) => {
        const table = document.createElement('table');
        table.className = 'users-table';

        const header = document.createElement('thead');
        const headerRow = document.createElement('tr');

        ['Name', 'Username', 'Email', 'Role', 'Actions'].forEach((heading) => {
            headerRow.append(createElement('th', heading));
        });

        header.append(headerRow);
        table.append(header);

        const body = document.createElement('tbody');

        users.forEach((user) => {
            const row = document.createElement('tr');

            row.append(createElement('td', user.displayName));
            row.append(createElement('td', user.username));
            row.append(createElement('td', user.email));
            row.append(createElement('td', user.role?.name || 'Customer'));

            const actions = document.createElement('td');

            const editButton = createElement('button', 'Edit');
            editButton.type = 'button';
            editButton.addEventListener('click', () => editUser(user));

            const deleteButton = createElement('button', 'Delete');
            deleteButton.type = 'button';
            deleteButton.addEventListener('click', () => removeUser(user));

            actions.append(editButton, deleteButton);
            row.append(actions);
            body.append(row);
        });

        table.append(body);
        usersContainer.append(table);
    };

    const editUser = async (user) => {
        const displayName = prompt('Display name:', user.displayName);
        if (displayName === null) return;

        const username = prompt('Username:', user.username);
        if (username === null) return;

        const email = prompt('Email:', user.email);
        if (email === null) return;

        try {
            const response = await fetch(`/api/users/${user._id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    displayName,
                    username,
                    email
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(data, 'Unable to update user.')
                );
            }

            await loadUsers();

            showMessage(
                data.message || 'User updated successfully.',
                'success'
            );
        } catch (error) {
            showMessage(error.message, 'error');
        }
    };

    const removeUser = async (user) => {
        if (!confirm(`Delete the account for ${user.displayName}?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${user._id}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(data, 'Unable to delete user.')
                );
            }

            const isCurrentUser =
                currentUser &&
                String(currentUser.id) === String(user._id);

            if (isCurrentUser) {
                showMessage(
                    data.message || 'User deleted successfully.',
                    'success'
                );

                window.location.href = '/login';
                return;
            }

            await loadUsers();

            showMessage(
                data.message || 'User deleted successfully.',
                'success'
            );
        } catch (error) {
            showMessage(error.message, 'error');
        }
    };

    // Search users after a short delay.
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);

            searchTimeout = setTimeout(() => {
                currentPage = 1;
                loadUsers();
            }, 300);
        });
    }

    // Reload users immediately when the role changes.
    if (roleFilter) {
        roleFilter.addEventListener('change', () => {
            currentPage = 1;
            loadUsers();
        });
    }

    // Previous page.
    if (previousButton) {
        previousButton.addEventListener('click', () => {
            if (pagination?.hasPreviousPage) {
                currentPage -= 1;
                loadUsers();
            }
        });
    }

    // Next page.
    if (nextButton) {
        nextButton.addEventListener('click', () => {
            if (pagination?.hasNextPage) {
                currentPage += 1;
                loadUsers();
            }
        });
    }

    loadUsers();
});
