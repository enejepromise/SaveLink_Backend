const supabase = require('../config/supabase');
const { handleError } = require('../utils/errorHandler');

/**
 * Send a new message in an incident conversation
 */
const sendMessage = async (req, res) => {
  try {
    const { incident_id, message_content, channel = 'in_app' } = req.body;
    const sender_id = req.user.id;

    // Verify the incident exists
    const { data: incident, error: incidentError } = await supabase
      .from('incidents')
      .select('id, citizen_id, assigned_personnel_id')
      .eq('id', incident_id)
      .single();

    if (incidentError) {
      return handleError(res, incidentError, 'Incident not found');
    }

    // Verify the user is either the citizen who reported the incident or the assigned personnel
    if (incident.citizen_id !== sender_id && incident.assigned_personnel_id !== sender_id) {
      return res.status(403).json({
        error: 'Unauthorized to send messages for this incident'
      });
    }

    // Insert the message
    const { data, error } = await supabase
      .from('messages')
      .insert({
        incident_id,
        sender_id,
        message_content,
        channel
      })
      .select();

    if (error) {
      return handleError(res, error, 'Failed to send message');
    }

    // If this is an SMS message, we would integrate with SMS provider here
    // This is a placeholder for future SMS integration
    if (channel === 'sms') {
      // TODO: Integrate with Twilio/Termi for SMS delivery
      console.log('SMS message would be sent here in production');
    }

    res.status(201).json({
      message: 'Message sent successfully',
      data: data[0]
    });
  } catch (error) {
    handleError(res, error, 'Error sending message');
  }
};

/**
 * Get all messages for a specific incident
 */
const getIncidentMessages = async (req, res) => {
  try {
    const { incident_id } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const user_id = req.user.id;

    // Verify the incident exists and user has access
    const { data: incident, error: incidentError } = await supabase
      .from('incidents')
      .select('id, citizen_id, assigned_personnel_id')
      .eq('id', incident_id)
      .single();

    if (incidentError) {
      return handleError(res, incidentError, 'Incident not found');
    }

    // Check if user is authorized to view these messages
    if (incident.citizen_id !== user_id && incident.assigned_personnel_id !== user_id) {
      return res.status(403).json({
        error: 'Unauthorized to view messages for this incident'
      });
    }

    // Get messages with sender information
    const { data, error, count } = await supabase
      .from('messages')
      .select('*, sender_id(id, full_name, phone_number, user_role)', { count: 'exact' })
      .eq('incident_id', incident_id)
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      return handleError(res, error, 'Failed to retrieve messages');
    }

    res.status(200).json({
      data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    handleError(res, error, 'Error retrieving messages');
  }
};

module.exports = {
  sendMessage,
  getIncidentMessages
};