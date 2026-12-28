import { redirect } from "next/navigation";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ParentApprovePage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  redirect(
    token
      ? `/eligibility/approve?token=${encodeURIComponent(token)}`
      : "/eligibility",
  );
}
