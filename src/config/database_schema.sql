-- Enable PostGIS extension for geospatial functionality
CREATE EXTENSION IF NOT EXISTS postgis;

-- Profiles for ALL users (citizens, security, admins)
-- This table is linked 1-to-1 with Supabase's 'auth.users' table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL UNIQUE,
  full_name TEXT,
  state TEXT,
  lga TEXT,
  community TEXT,
  emergency_contacts JSONB, -- e.g., [{"name": "Jane", "phone": "080..."}]
  medical_conditions TEXT,
  
  -- Role Management
  user_role TEXT NOT NULL DEFAULT 'citizen', -- 'citizen', 'security', 'admin'
  
  -- Security Personnel Specific Fields
  agency_name TEXT, -- e.g., "Nigeria Police Force"
  personnel_type TEXT, -- 'police', 'vigilante', 'soldier', 'dss'
  rank_title TEXT,
  is_verified BOOLEAN DEFAULT false,
  is_on_duty BOOLEAN DEFAULT false,
  
  -- Real-time location for security personnel (CRITICAL)
  -- We use PostGIS 'geography' type for accurate distance calculation
  current_location geography(POINT, 4326),
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create a GIST index for fast geospatial queries on 'current_location'
CREATE INDEX profiles_location_idx ON public.profiles USING GIST (current_location);

-- Table to store all emergency incidents
CREATE TABLE public.incidents (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  
  -- Who triggered it?
  citizen_id UUID NOT NULL REFERENCES public.profiles(id),
  
  -- What is it?
  incident_type TEXT NOT NULL, -- 'robbery', 'kidnapping', 'assault'
  initial_location geography(POINT, 4326) NOT NULL,
  
  -- What is the status?
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'acknowledged', 'on_route', 'resolved', 'false_alarm'
  
  -- Who is handling it?
  assigned_personnel_id UUID REFERENCES public.profiles(id),
  
  -- Additional details
  description TEXT,
  resolved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable Realtime for the incidents table
ALTER TABLE public.incidents REPLICA IDENTITY FULL;
-- This publication tells Supabase to broadcast changes on this table
CREATE PUBLICATION supabase_realtime FOR TABLE public.incidents;

-- Table for in-app / SMS-fallback chat
CREATE TABLE public.messages (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  incident_id BIGINT NOT NULL REFERENCES public.incidents(id),
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  message_content TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'in_app', -- 'in_app' or 'sms'
  is_read BOOLEAN DEFAULT false
);

-- Table for app feedback
CREATE TABLE public.feedback (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES public.profiles(id), -- Can be null for guest feedback
  subject TEXT,
  message TEXT NOT NULL,
  is_resolved BOOLEAN DEFAULT false
);

-- Table for multi-language strings
CREATE TABLE public.i18n_strings (
  key TEXT NOT NULL,
  lang_code TEXT NOT NULL, -- 'en', 'ig', 'ha', 'yo', 'pi' (Pidgin)
  value TEXT NOT NULL,
  PRIMARY KEY (key, lang_code)
);

-- Create a stored procedure for finding nearby security personnel
CREATE OR REPLACE FUNCTION find_nearby_security(user_location geography, search_radius float)
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  phone_number TEXT,
  agency_name TEXT,
  personnel_type TEXT,
  rank_title TEXT,
  distance float
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.full_name,
    p.phone_number,
    p.agency_name,
    p.personnel_type,
    p.rank_title,
    ST_Distance(p.current_location, user_location) as distance
  FROM 
    profiles p
  WHERE 
    p.user_role = 'security'
    AND p.is_verified = true
    AND p.is_on_duty = true
    AND ST_DWithin(p.current_location, user_location, search_radius)
  ORDER BY 
    distance ASC;
END;
$$ LANGUAGE plpgsql;

-- Set up Row Level Security (RLS) policies
-- Profiles table policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Everyone can read basic profile info
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles
  FOR SELECT USING (true);

-- Users can update their own profiles
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Incidents table policies
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;

-- Everyone can view incidents
CREATE POLICY "Incidents are viewable by everyone" ON public.incidents
  FOR SELECT USING (true);

-- Citizens can create incidents
CREATE POLICY "Citizens can create incidents" ON public.incidents
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND user_role = 'citizen'
    )
  );

-- Security personnel can update incidents
CREATE POLICY "Security can update incidents" ON public.incidents
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND (user_role = 'security' OR user_role = 'admin')
    )
  );

-- Messages table policies
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Messages are viewable by participants
CREATE POLICY "Messages are viewable by participants" ON public.messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.incidents i
      WHERE i.id = incident_id AND (i.citizen_id = auth.uid() OR i.assigned_personnel_id = auth.uid())
    )
  );

-- Messages can be created by participants
CREATE POLICY "Messages can be created by participants" ON public.messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.incidents i
      WHERE i.id = incident_id AND (i.citizen_id = auth.uid() OR i.assigned_personnel_id = auth.uid())
    )
  );

-- Feedback table policies
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- Anyone can create feedback
CREATE POLICY "Anyone can create feedback" ON public.feedback
  FOR INSERT WITH CHECK (true);

-- Only admins can view all feedback
CREATE POLICY "Admins can view all feedback" ON public.feedback
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND user_role = 'admin'
    )
  );

-- Users can view their own feedback
CREATE POLICY "Users can view own feedback" ON public.feedback
  FOR SELECT USING (user_id = auth.uid());