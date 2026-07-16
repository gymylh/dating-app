export type MatchSummary = {
  matchId: string
  matchedAt: string
  userId: string
  name: string
  age: number | null
  photoPath: string | null
  lastMessage: { body: string; createdAt: string } | null
}
