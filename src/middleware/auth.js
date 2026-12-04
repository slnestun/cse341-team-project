import User from '../models/schemas/users.js';

const loadSessionUser = async (req, res, next) => {
    const sessionUser = req.session?.user;

    if (!sessionUser?.id) {
        req.user = null;
        res.locals.user = null;
        return next();
    }

    try {
        const existingUser = await User.exists({
            _id: sessionUser.id
        });

        if (!existingUser) {
            return req.session.destroy((error) => {
                if (error) {
                    return next(error);
                }

                req.user = null;
                res.locals.user = null;

                return next();
            });
        }

        req.user = sessionUser;
        res.locals.user = req.user;

        return next();
    } catch (error) {
        return next(error);
    }
};

const isLoggedIn = (req) => Boolean(req.user);

const hasRole = (req, role) => req.user.role === role;

const requireApiLogin = (req, res, next) => {
    if (!isLoggedIn(req)) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    return next();
};

const requirePageLogin = (req, res, next) => {
    if (!isLoggedIn(req)) {
        return res.redirect('/login');
    }

    return next();
};

const requireApiRole = (role) => (req, res, next) => {
    if (!isLoggedIn(req)) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    if (!hasRole(req, role)) {
        return res.status(403).json({ message: 'Forbidden' });
    }

    return next();
};

const requirePageRole = (role) => (req, res, next) => {
    if (!isLoggedIn(req)) {
        return res.redirect('/login');
    }

    if (!hasRole(req, role)) {
        return res.status(403).render('errors/403', {
            title: 'Access Denied'
        });
    }

    return next();
};

export {
    loadSessionUser,
    requireApiLogin,
    requirePageLogin,
    requireApiRole,
    requirePageRole
};
