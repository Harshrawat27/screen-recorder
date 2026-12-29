// Who gets the pet in the Studio editor: a few accounts for now, listed by email in PET_EMAILS
// (comma-separated, set on the server). Checked on the server; everyone else never loads the pet's code.
export function petAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  return (process.env.PET_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}
