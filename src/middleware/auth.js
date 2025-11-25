const supabase = require('../config/supabase');

// Middleware to verify JWT token from Supabase
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }
    
    const token = authHeader.split(' ')[1];
    
    // Verify the JWT token with Supabase
    const { data, error } = await supabase.auth.getUser(token);
    
    if (error || !data.user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
    
    // Add user data to request object
    req.user = data.user;
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Unauthorized: Token verification failed' });
  }
};

// Middleware to check if user has admin role
const requireAdmin = async (req, res, next) => {
  try {
    // First verify the token
    await verifyToken(req, res, async () => {
      // Check if user has admin role
      const { data, error } = await supabase
        .from('profiles')
        .select('user_role')
        .eq('id', req.user.id)
        .single();
      
      if (error || !data || data.user_role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden: Admin access required' });
      }
      
      next();
    });
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(403).json({ error: 'Forbidden: Admin verification failed' });
  }
};

// Middleware to check if user has security role
const requireSecurity = async (req, res, next) => {
  try {
    // First verify the token
    await verifyToken(req, res, async () => {
      // Check if user has security role
      const { data, error } = await supabase
        .from('profiles')
        .select('user_role, is_verified')
        .eq('id', req.user.id)
        .single();
      
      if (error || !data || data.user_role !== 'security' || !data.is_verified) {
        return res.status(403).json({ error: 'Forbidden: Verified security personnel access required' });
      }
      
      next();
    });
  } catch (error) {
    console.error('Security verification error:', error);
    res.status(403).json({ error: 'Forbidden: Security verification failed' });
  }
};

module.exports = {
  verifyToken,
  requireAdmin,
  requireSecurity
};