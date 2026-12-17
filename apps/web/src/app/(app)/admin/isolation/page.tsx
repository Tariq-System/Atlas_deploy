import { redirect } from 'next/navigation';

/**
 * Hidden at the request of the project owner: data isolation is not needed in the interface for now. The isolation check in the API
 * (row-level security) is untouched and the page can be brought back from the history of the repository. Old links land on the
 * command centre. The request is recorded in the audit log and in docs/HIDDEN-FEATURES.md.
 */
export default function IsolationHidden() {
  redirect('/');
}
