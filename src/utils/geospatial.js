/**
 * Utility functions for geospatial operations
 */

/**
 * Create a PostGIS point from latitude and longitude
 * @param {number} longitude - The longitude coordinate
 * @param {number} latitude - The latitude coordinate
 * @returns {string} - PostGIS point in WKT format
 */
const createPoint = (longitude, latitude) => {
  if (!longitude || !latitude) {
    throw new Error('Both longitude and latitude are required');
  }
  
  // Validate coordinates
  if (longitude < -180 || longitude > 180) {
    throw new Error('Longitude must be between -180 and 180');
  }
  
  if (latitude < -90 || latitude > 90) {
    throw new Error('Latitude must be between -90 and 90');
  }
  
  return `POINT(${longitude} ${latitude})`;
};

/**
 * Calculate the distance between two points in kilometers
 * This is a JavaScript implementation for reference, but actual distance calculations
 * should be done in PostgreSQL using PostGIS for better performance
 * 
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} - Distance in kilometers
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c; // Distance in km
  
  return distance;
};

/**
 * Convert degrees to radians
 * @param {number} deg - Degrees
 * @returns {number} - Radians
 */
const deg2rad = (deg) => {
  return deg * (Math.PI/180);
};

/**
 * Generate SQL for finding points within a radius
 * This is a helper function to generate SQL for PostGIS
 * 
 * @param {string} locationColumn - The column name containing the PostGIS point
 * @param {number} longitude - Center point longitude
 * @param {number} latitude - Center point latitude
 * @param {number} radiusKm - Radius in kilometers
 * @returns {string} - SQL condition for PostGIS
 */
const withinRadiusSQL = (locationColumn, longitude, latitude, radiusKm) => {
  return `ST_DWithin(
    ${locationColumn},
    ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326),
    ${radiusKm * 1000}
  )`;
};

module.exports = {
  createPoint,
  calculateDistance,
  withinRadiusSQL
};