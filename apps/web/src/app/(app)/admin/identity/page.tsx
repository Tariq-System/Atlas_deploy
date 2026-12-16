import { redirect } from 'next/navigation';

/**
 * The identity and sign-in page was removed from the interface: this project signs in with user names and passwords only, which is
 * simpler to run and to explain. The single sign-on code in the API is untouched and unused (no provider is configured), so the
 * page can be brought back from the history of the repository if it is ever needed. Old links land on the users page.
 */
export default function IdentityRemoved() {
  redirect('/admin/users');
}
