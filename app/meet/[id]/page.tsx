'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { LocationSetup } from '@/components/meeting/LocationSetup'

export default function MeetPage() {
  const params = useParams()
  const meetingId = params.id as string
  const [user, setUser] = useState<any>(null)
  const [meeting, setMeeting] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const getUserAndMeeting = async () => {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)

      // Get meeting data
      const { data: meetingData, error } = await supabase
        .from('WhereToMeet-meetings')
        .select('*')
        .eq('id', meetingId)
        .single()

      if (error) {
        console.error('Error fetching meeting:', error)
        setLoading(false)
        return
      }

      setMeeting(meetingData)
      setLoading(false)
    }

    getUserAndMeeting()
  }, [meetingId, supabase])

  if (loading) return <div>Loading...</div>
  if (!meeting) return <div>Meeting not found</div>

  const isCreator = user?.id === meeting.creator_id
  const hasBothLocations = meeting.creator_location && meeting.invitee_location

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Meeting Setup</h1>
      
      {!hasBothLocations ? (
        <LocationSetup 
          user={user} 
          meetingId={meetingId} 
          isAnonymous={!user}
        />
      ) : (
        <>
          {/* Places when both locations set - only show for invitees, not creator */}
          {hasBothLocations && !isCreator && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <h3 className="text-lg font-semibold mb-2">Waiting for Meeting Creator</h3>
              <p className="text-gray-600">
                The meeting creator will now choose a place from their dashboard and schedule the calendar event.
              </p>
            </div>
          )}
          
          {/* Show locations for both creator and invitees when both are set */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="p-4 bg-gray-50 rounded-lg">
              <strong>Creator's location:</strong><br />
              {meeting.creator_location?.displayName || 'Location set'}
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <strong>Your location:</strong><br />
              {meeting.invitee_location?.displayName || 'Location set'}
            </div>
          </div>
        </>
      )}
    </div>
  )
}