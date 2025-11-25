const supabase = require('../config/supabase');
const { handleError } = require('../utils/errorHandler');
const { createPoint, withinRadiusSQL } = require('../utils/geospatial');

// Report a new incident
const reportIncident = async (req, res) => {
  try {
    const { incident_type, latitude, longitude, description } = req.body;
    const citizen_id = req.user.id;
    
    if (!incident_type || !latitude || !longitude) {
      return res.status(400).json({ error: 'Incident type, latitude, and longitude are required' });
    }
    
    // Create PostGIS point from coordinates using utility function
    const point = createPoint(longitude, latitude);
    
    const { data, error } = await supabase
      .from('incidents')
      .insert({
        citizen_id,
        incident_type,
        initial_location: point,
        description,
        status: 'pending'
      })
      .select();
    
    if (error) throw error;
    
    // TODO: Send notifications to nearby security personnel
    
    res.status(201).json({ 
      message: 'Incident reported successfully',
      incident: data[0]
    });
  } catch (error) {
    const { status, message } = handleError(error, 'reportIncident');
    res.status(status).json({ error: message });
  }
};

// Get all incidents (with pagination and filtering)
const getIncidents = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, incident_type, latitude, longitude, radius } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase
      .from('incidents')
      .select(`
        *,
        citizen:citizen_id (id, full_name, phone_number),
        responder:assigned_personnel_id (id, full_name, phone_number, agency_name)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (status) {
      query = query.eq('status', status);
    }
    
    if (incident_type) {
      query = query.eq('incident_type', incident_type);
    }
    
    // Apply geospatial filter if coordinates and radius are provided
    if (latitude && longitude && radius) {
      // Use RPC function for geospatial query
      const { data: nearbyIncidents, error: rpcError } = await supabase.rpc(
        'find_incidents_within_radius',
        { 
          lat: parseFloat(latitude), 
          lng: parseFloat(longitude), 
          radius_km: parseFloat(radius)
        }
      );
      
      if (rpcError) {
        // Fallback to regular query if RPC fails
        const geoFilter = withinRadiusSQL('initial_location', longitude, latitude, radius);
        query = query.filter(geoFilter);
      } else {
        // If RPC succeeded, filter by the returned incident IDs
        const incidentIds = nearbyIncidents.map(incident => incident.id);
        query = query.in('id', incidentIds);
      }
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      incidents: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    const { status, message } = handleError(error, 'getIncidents');
    res.status(status).json({ error: message });
  }
};

// Get incident by ID
const getIncidentById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('incidents')
      .select(`
        *,
        citizen:citizen_id (id, full_name, phone_number),
        responder:assigned_personnel_id (id, full_name, phone_number, agency_name)
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    
    res.status(200).json(data);
  } catch (error) {
    const { status, message } = handleError(error, 'getIncidentById');
    res.status(status).json({ error: message });
  }
};

// Update incident status
const updateIncidentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, assigned_personnel_id } = req.body;
    
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }
    
    // Validate status value
    const validStatuses = ['pending', 'acknowledged', 'on_route', 'resolved', 'false_alarm'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ 
        error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
      });
    }
    
    const updateData = { status };
    
    // If status is resolved, add resolved_at timestamp
    if (status === 'resolved') {
      updateData.resolved_at = new Date().toISOString();
    }
    
    // If assigned_personnel_id is provided, update it
    if (assigned_personnel_id) {
      updateData.assigned_personnel_id = assigned_personnel_id;
    }
    
    const { data, error } = await supabase
      .from('incidents')
      .update(updateData)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'Incident status updated successfully',
      incident: data[0]
    });
  } catch (error) {
    const { status, message } = handleError(error, 'updateIncidentStatus');
    res.status(status).json({ error: message });
  }
};

// Get incidents reported by the current user
const getUserIncidents = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase
      .from('incidents')
      .select('*', { count: 'exact' })
      .eq('citizen_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
      
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      incidents: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    const { status, message } = handleError(error, 'getUserIncidents');
    res.status(status).json({ error: message });
  }
};

// Find incidents near a specific location
const getNearbyIncidents = async (req, res) => {
  try {
    const { latitude, longitude, radius = 5 } = req.query; // Default 5km radius
    
    if (!latitude || !longitude) {
      return res.status(400).json({
        error: 'Latitude and longitude are required'
      });
    }
    
    // Call the Supabase RPC function for finding nearby incidents
    const { data, error } = await supabase.rpc(
      'find_incidents_within_radius',
      { 
        lat: parseFloat(latitude), 
        lng: parseFloat(longitude), 
        radius_km: parseFloat(radius)
      }
    );
    
    if (error) throw error;
    
    res.status(200).json({
      incidents: data,
      meta: {
        center: { latitude, longitude },
        radius_km: parseFloat(radius),
        count: data.length
      }
    });
  } catch (error) {
    const { status, message } = handleError(error, 'getNearbyIncidents');
    res.status(status).json({ error: message });
  }
};

module.exports = {
  reportIncident,
  getIncidents,
  getIncidentById,
  updateIncidentStatus,
  getUserIncidents,
  getNearbyIncidents
};