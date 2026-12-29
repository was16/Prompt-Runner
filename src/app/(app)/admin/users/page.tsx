import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/server/auth/current-user";
import { listUsers } from "@/server/users/users-service";

import { InviteForm, ResendForm } from "./invite-forms";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  await requireAdmin();
  const users = await listUsers();
  return (
    <>
      <h1 className="text-3xl wrap-anywhere">Users</h1>
      <section aria-labelledby="invite-heading" className="space-y-3 rounded-xl border bg-card p-5">
        <h2 id="invite-heading" className="text-lg">
          Invite someone
        </h2>
        <InviteForm />
      </section>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>{user.email}</TableCell>
              <TableCell>{user.role === "admin" ? "Admin" : "User"}</TableCell>
              <TableCell>
                <Badge variant={user.pending ? "outline" : "secondary"}>
                  {user.pending ? "Pending" : "Active"}
                </Badge>
              </TableCell>
              <TableCell>{user.pending && <ResendForm email={user.email} />}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
