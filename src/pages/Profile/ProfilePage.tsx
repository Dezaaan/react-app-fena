import { useSuspenseQuery } from "@tanstack/react-query";

import { authQueries } from "@/features/auth/api/authQueries";
import type { Role } from "@/features/auth/types";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import { PageContent } from "@/shared/content/PageContent";
import { formatDate } from "@/shared/utils/formatDate";
import styles from "./ProfilePage.module.scss";

const ROLE_LABELS: Record<Role, string> = {
  user: "User",
  viewer: "Viewer",
};

const ProfilePage = () => {
  // In the cache already: the route's loader fetched it.
  const { data } = useSuspenseQuery(authQueries.me());

  return (
    <div>
      <PageHeader />

      <dl className={styles.details}>
        <dt>Email</dt>
        <dd>{data.user.email}</dd>
        <dt>Role</dt>
        <dd>{ROLE_LABELS[data.user.role]}</dd>
        <dt>Member since</dt>
        <dd>{formatDate(data.user.createdAt)}</dd>
      </dl>

      <PageContent />
    </div>
  );
};

export default ProfilePage;
