# SafeLink Nigeria Backend

Backend API for SafeLink Nigeria - Emergency Response System

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- Supabase account

### Installation
1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```
3. Create a `.env` file based on `.env.example` and fill in your Supabase credentials

### Database Setup
1. Create a new Supabase project
2. Execute the SQL in `src/config/database_schema.sql` in the Supabase SQL Editor
3. This will set up all necessary tables with proper relationships and security policies

### Running the Server
- Development mode: `npm run dev`
- Production mode: `npm start`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/phone-login` - Request OTP for phone login
- `POST /api/auth/verify-otp` - Verify phone OTP
- `POST /api/auth/logout` - Logout user

### Profiles
- `GET /api/profiles/:id` - Get user profile
- `PUT /api/profiles/:id` - Update user profile
- `PUT /api/profiles/:id/location` - Update security personnel location
- `GET /api/profiles/nearby` - Get nearby security personnel

### Incidents
- `POST /api/incidents` - Report a new incident
- `GET /api/incidents` - Get all incidents (with pagination)
- `GET /api/incidents/:id` - Get incident by ID
- `PUT /api/incidents/:id/status` - Update incident status

## Security Features
- JWT authentication via Supabase
- Row Level Security (RLS) policies
- Role-based access control