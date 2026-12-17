export default function AuthUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <div class="auth-unavailable" role="status">
      <h3>Accounts are temporarily unavailable.</h3>
      <p>You can still build and preview a portfolio. Your preview is saved in this browser until you publish.</p>
      <div class="actions">
        <a class="btn btn--primary" href="/wizard">Build a preview</a>
        <a class="btn btn--secondary" href={retryHref}>Try again</a>
        <a class="tertiary" href="/">Back to homepage</a>
      </div>
    </div>
  );
}
