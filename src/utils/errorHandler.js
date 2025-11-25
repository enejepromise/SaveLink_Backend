/**
 * Handles Supabase errors and other API errors consistently
 * @param {Error} error - The error object
 * @param {string} context - Context where the error occurred
 * @returns {Object} Standardized error object
 */
const handleError = (error, context) => {
  console.error(`Error in ${context}:`, error);
  
  // Handle Supabase specific errors
  if (error.code) {
    switch (error.code) {
      case '23505': // Unique violation
        return {
          status: 409,
          message: 'A record with this information already exists'
        };
      case '23503': // Foreign key violation
        return {
          status: 400,
          message: 'Referenced record does not exist'
        };
      case 'P0001': // Raised exception
        return {
          status: 400,
          message: error.message || 'Database constraint violation'
        };
      default:
        return {
          status: 500,
          message: error.message || 'An unexpected database error occurred'
        };
    }
  }
  
  // Handle authentication errors
  if (error.message && (
    error.message.includes('auth') || 
    error.message.includes('password') || 
    error.message.includes('email') ||
    error.message.includes('token')
  )) {
    return {
      status: 401,
      message: error.message
    };
  }
  
  // Default error response
  return {
    status: 500,
    message: error.message || 'An unexpected error occurred'
  };
};

module.exports = { handleError };