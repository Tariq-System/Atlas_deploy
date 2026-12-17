import { redirect } from 'next/navigation';

/** Questionnaires were removed; their links lead to the task list. */
export default function Page() {
  redirect('/tasks');
}
