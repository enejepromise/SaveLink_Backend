const supabase = require('../config/supabase');
const { handleError } = require('../utils/errorHandler');
const { createPoint, withinRadiusSQL } = require('../utils/geospatial');

// Get user profile by ID
const getProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = id || req.user.id;
    
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    
    res.status(200).json(data);
  } catch (error) {
    const { status, message } = handleError(error, 'getProfile');
    res.status(status).json({ error: message });
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const profileData = req.body;
    
    // Ensure user can only update their own profile unless they're an admin
    if (id !== req.user.id) {
      const { data: userRole } = await supabase
        .from('profiles')
        .select('user_role')
        .eq('id', req.user.id)
        .single();
      
      if (!userRole || userRole.user_role !== 'admin') {
        return res.status(403).json({ error: 'Unauthorized to update this profile' });
      }
    }
    
    // Remove protected fields that shouldn't be updated directly
    delete profileData.id;
    delete profileData.user_role; // Role changes should be handled separately
    
    const { data, error } = await supabase
      .from('profiles')
      .update(profileData)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'Profile updated successfully',
      profile: data[0]
    });
  } catch (error) {
    const { status, message } = handleError(error, 'updateProfile');
    res.status(status).json({ error: message });
  }
};

// Update security personnel location
const updateLocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { latitude, longitude } = req.body;
    
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }
    
    // Ensure user can only update their own location
    if (id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to update this location' });
    }
    
    // Get current profile to check role
    const { data: currentProfile, error: profileError } = await supabase
      .from('profiles')
      .select('user_role, is_verified')
      .eq('id', id)
      .single();
    
    if (profileError) throw profileError;
    
    // Only security personnel can update their location
    if (currentProfile.user_role !== 'security') {
      return res.status(403).json({
        error: 'Only security personnel can update their location'
      });
    }
    
    // Only verified security personnel can update their location
    if (!currentProfile.is_verified) {
      return res.status(403).json({
        error: 'Only verified security personnel can update their location'
      });
    }
    
    // Create PostGIS point from coordinates using utility function
    const point = createPoint(longitude, latitude);
    
    const { data, error } = await supabase
      .from('profiles')
      .update({ 
        current_location: point,
        last_location_update: new Date().toISOString()
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'Location updated successfully',
      profile: data[0]
    });
  } catch (error) {
    const { status, message } = handleError(error, 'updateLocation');
    res.status(status).json({ error: message });
  }
};

// Get nearby security personnel
const getNearbyPersonnel = async (req, res) => {
  try {
    const { latitude, longitude, radius = 5 } = req.query; // Default 5km radius
    
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }
    
    // Call the Supabase RPC function for finding nearby security personnel
    const { data, error } = await supabase.rpc(
      'find_nearby_security',
      { 
        lat: parseFloat(latitude), 
        lng: parseFloat(longitude), 
        radius_km: parseFloat(radius)
      }
    );
    
    if (error) {
      // Fallback to direct query if RPC fails
      const geoFilter = withinRadiusSQL('current_location', longitude, latitude, radius);
      
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('profiles')
        .select('id, full_name, phone_number, agency_name, user_role, current_location, last_location_update')
        .eq('user_role', 'security')
        .eq('is_verified', true)
        .eq('is_active', true)
        .filter(geoFilter);
      
      if (fallbackError) throw fallbackError;
      
      return res.status(200).json({
        personnel: fallbackData,
        meta: {
          center: { latitude, longitude },
          radius_km: parseFloat(radius),
          count: fallbackData.length,
          method: 'direct_query' // Indicate we used fallback method
        }
      });
    }
    
    res.status(200).json({
      personnel: data,
      meta: {
        center: { latitude, longitude },
        radius_km: parseFloat(radius),
        count: data.length,
        method: 'rpc' // Indicate we used RPC method
      }
    });
  } catch (error) {
    const { status, message } = handleError(error, 'getNearbyPersonnel');
    res.status(status).json({ error: message });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateLocation,
  getNearbyPersonnel
};