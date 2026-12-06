import { ProfileView } from "@/features/account/profile-view";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata = buildMetadata({
  title: "My Profile",
  description: "Your name and mobile number.",
  path: "/account/profile",
  noIndex: true,
});

export default function AccountProfilePage() {
  return <ProfileView />;
}
