// The sandbox has NO auth. This is the single hardcoded identity every mock
// service stamps on writes (createdBy, assignedTo). Production resolves the
// signed-in agent from the session — at merge time this file is dropped and
// the real identity flows in from auth.
export const MOCK_AGENT = {
  uid: "12",
  name: "Kartik Sharma",
  email: "kartik@northwind.example",
  role: "marketing_agent",
} as const;
