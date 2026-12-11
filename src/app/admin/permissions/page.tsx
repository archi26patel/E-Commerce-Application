import { redirect } from 'next/navigation';

export default function AdminPermissionsRedirectPage() {
  redirect('/admin/roles');
}
