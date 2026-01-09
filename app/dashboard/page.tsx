'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { LocationSetup } from '@/components/meeting/LocationSetup'
import { MeetingPlaces } from '@/components/meeting/MeetingPlaces'
import { toast } from 'sonner'

export default function Dashboard() {
  const [user, setUser] = useState<any>(null)
  const [pendingMeeting, setPendingMeeting] = useState<any>(null)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/')
        return
      }
      setUser(user)
    }
    getUser()
  }, [supabase, router])

  // Check for meetings where user is creator and both locations are set
  useEffect(() => {
    if (!user) return

    const checkForPendingMeetings = async () => {
      const { data: meetings, error } = await supabase
        .from('WhereToMeet-meetings')
        .select('*')
        .eq('creator_id', user.id)
        .not('creator_location', 'is', null)
        .not('invitee_location', 'is', null)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)

      if (!error && meetings && meetings.length > 0) {
        setPendingMeeting(meetings[0])
      } else {
        setPendingMeeting(null)
      }
    }

    checkForPendingMeetings()

    // Listen for changes to meetings
    const subscription = supabase
      .channel('meetings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'WhereToMeet-meetings',
        filter: `creator_id=eq.${user.id}`
      }, (payload) => {
        checkForPendingMeetings()
      })
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [user, supabase])

  const handlePlaceSelected = async (place: any) => {
    if (!pendingMeeting) return

    try {
      // Schedule calendar event
      const response = await fetch('/api/calendar/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          place: place
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to schedule meeting')
      }

      toast.success("Meeting scheduled! Check your Google Calendar.")

      // Clear the pending meeting after successful scheduling
      setPendingMeeting(null)

    } catch (error) {
      console.error('Error scheduling meeting:', error)
      toast.error("Failed to schedule meeting. Please try again.")
    }
  }

  if (!user) return <div>Loading...</div>

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Welcome to WhereToMeet</h1>
      
      {/* Always show LocationSetup for creating new meetings */}
      <div className="mb-8">
        <LocationSetup user={user} />
      </div>

      {/* Show meeting places when there's a pending meeting ready for selection */}
      {pendingMeeting && (
        <div className="mt-12 pt-8 border-t">
          <div className="mb-6 p-4 bg-green-50 rounded-lg">
            <h2 className="text-xl font-semibold mb-2">Meeting Ready!</h2>
            <p className="text-gray-600 mb-4">
              Both you and your friend have set your locations. Choose a meeting spot below.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <strong>Your location:</strong><br />
                {pendingMeeting.creator_location?.displayName || 'Location set'}
              </div>
              <div>
                <strong>Friend's location:</strong><br />
                {pendingMeeting.invitee_location?.displayName || 'Location set'}
              </div>
            </div>
          </div>
          <MeetingPlaces 
            meeting={pendingMeeting} 
            onPlaceSelected={handlePlaceSelected}
          />
        </div>
      )}
    </div>
  )
}