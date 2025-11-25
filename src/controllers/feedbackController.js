const supabase = require('../config/supabase');
const { handleError } = require('../utils/errorHandler');

/**
 * Submit feedback for an incident
 */
const submitFeedback = async (req, res) => {
  try {
    const { incident_id, rating, comments } = req.body;
    const user_id = req.user.id;
    
    // Verify the incident exists and is resolved
    const { data: incident, error: incidentError } = await supabase
      .from('incidents')
      .select('id, status, citizen_id')
      .eq('id', incident_id)
      .single();
    
    if (incidentError) {
      return handleError(res, incidentError, 'Incident not found');
    }
    
    // Only the citizen who reported the incident can submit feedback
    if (incident.citizen_id !== user_id) {
      return res.status(403).json({
        error: 'Only the citizen who reported the incident can submit feedback'
      });
    }
    
    // Feedback can only be submitted for resolved incidents
    if (incident.status !== 'resolved') {
      return res.status(400).json({
        error: 'Feedback can only be submitted for resolved incidents'
      });
    }
    
    // Check if feedback already exists
    const { data: existingFeedback, error: feedbackError } = await supabase
      .from('feedback')
      .select('id')
      .eq('incident_id', incident_id)
      .single();
    
    if (existingFeedback) {
      return res.status(400).json({
        error: 'Feedback has already been submitted for this incident'
      });
    }
    
    // Insert feedback
    const { data, error } = await supabase
      .from('feedback')
      .insert({
        incident_id,
        user_id,
        rating,
        comments
      })
      .select();
    
    if (error) {
      return handleError(res, error, 'Failed to submit feedback');
    }
    
    res.status(201).json({
      message: 'Feedback submitted successfully',
      feedback: data[0]
    });
  } catch (error) {
    handleError(res, error, 'Error submitting feedback');
  }
};

/**
 * Get feedback for an incident
 */
const getFeedback = async (req, res) => {
  try {
    const { incident_id } = req.params;
    
    const { data, error } = await supabase
      .from('feedback')
      .select('*, user_id(id, full_name)')
      .eq('incident_id', incident_id)
      .single();
    
    if (error) {
      return handleError(res, error, 'Feedback not found');
    }
    
    res.status(200).json(data);
  } catch (error) {
    handleError(res, error, 'Error retrieving feedback');
  }
};

/**
 * Get all feedback (admin only)
 */
const getAllFeedback = async (req, res) => {
  try {
    const { page = 1, limit = 10, min_rating, max_rating } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase
      .from('feedback')
      .select('*, user_id(id, full_name), incident_id(id, incident_type)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    
    // Apply rating filters if provided
    if (min_rating) {
      query = query.gte('rating', parseInt(min_rating));
    }
    
    if (max_rating) {
      query = query.lte('rating', parseInt(max_rating));
    }
    
    const { data, error, count } = await query;
    
    if (error) {
      return handleError(res, error, 'Failed to retrieve feedback');
    }
    
    res.status(200).json({
      feedback: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    handleError(res, error, 'Error retrieving feedback');
  }
};

module.exports = {
  submitFeedback,
  getFeedback,
  getAllFeedback
};