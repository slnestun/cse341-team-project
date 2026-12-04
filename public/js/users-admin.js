document.addEventListener('DOMContentLoaded', () => {
    const usersContainer = document.getElementById('users-container');
    const loadingMessage = document.getElementById('users-loading');
    const messageContainer = document.getElementById('users-message');

    if (!usersContainer) return;

    let currentUser = null;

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

    const loadUsers = async () => {
        if (loadingMessage) {
            loadingMessage.hidden = false;
        }

        usersContainer.replaceChildren();

        try {
            const response = await fetch('/api/users');
            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(data, 'Unable to load user accounts.')
                );
            }

            currentUser = data.currentUser || null;

            if (loadingMessage) {
                loadingMessage.hidden = true;
            }

            if (!Array.isArray(data.users) || data.users.length === 0) {
                showMessage('No user accounts found.');
                return;
            }

            showMessage('');
            renderUsers(data.users);
        } catch (error) {
            if (loadingMessage) {
                loadingMessage.hidden = true;
            }

            showMessage(error.message, 'error');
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

    loadUsers();
});
