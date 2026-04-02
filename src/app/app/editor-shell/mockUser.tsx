"use client"

type MockUser = {
  id: string
  fullName: string | null
  username?: string | null
  primaryEmailAddress?: { emailAddress: string } | null
}

export function useMockUser() {
  return {
    user: {
      id: "test-user-123",
      fullName: "Test User",
      username: null,
      primaryEmailAddress: null
    } as MockUser,
    isLoaded: true
  }
}

export function MockUserButton() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold">
      T
    </div>
  )
}
