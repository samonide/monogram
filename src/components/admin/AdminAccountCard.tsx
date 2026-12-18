interface Props {
  displayName: string;
  email: string;
  initials: string;
}

export function AdminAccountCard({ displayName, email, initials }: Props) {
  return (
    <div class="ad-account-card">
      <span class="ad-avatar ad-avatar--lg" aria-hidden="true">{initials}</span>
      <div class="min-w-0">
        <p class="ad-account-name">{displayName}</p>
        <p class="ad-account-email">{email}</p>
        <span class="ad-chip ad-chip--accent ad-account-chip">Admin access</span>
      </div>
    </div>
  );
}
