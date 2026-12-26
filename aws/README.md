# Optional GitHub sign-in for a hosted check

The public site and the downloaded clients work independently. An empty `site/service.json` disables hosted checks. No workflow in this repository has an AWS credential or creates any cloud resource.

## What the visitor does

1. Enter one public hostname and confirm permission. Click **Sign in with GitHub**. The browser requests no extra scopes, generates a random state and uses PKCE S256. Only a matching return from GitHub can initiate the first backend call.
2. Add the short-lived TXT record under `_qready` to prove control of that hostname. Click **Verify and test**. Remove the record afterwards.
3. Read the report in the browser. Closing the page, signing out or finishing the test clears the session and links from that page. A copied bearer credential remains valid until expiry.

## What the service enforces

- The OAuth callback is `https://caripson.github.io/QReady/auth/`. The backend exchanges the one-time code and checks the account type and numeric ID with GitHub. It discards the GitHub access token. A fresh login, tab or changed username does not reset a quota.
- Only the exact `/session` route is public. CloudFront must require a trusted key group on the default behaviour. The [AWS SDK](https://pkg.go.dev/github.com/aws/aws-sdk-go-v2/feature/cloudfront/sign) issues SHA-256 signed URLs with a dedicated P-256 key. The first path is bound to the session. The verification path also includes the digest of the exact request. No host, GitHub ID or proof appears in the link. `edge.js` checks the path and headers. CloudFront checks the [signature](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-signed-urls.html). A viewer function alone is insufficient.
- Restrict the Lambda URL to AWS_IAM and the exact distribution via [origin access control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-lambda.html). Use us-east-1, no cache, no access logging, one concurrent invocation, no retry and a ten-second timeout. The viewer handles preflights. Keep secrets in the backend. The checked-in viewer is disabled.
- A session lasts 20 minutes. Its TXT proof lasts at most ten minutes. The service validates the proof, checks every DNS answer twice and pins one public address to a normal TLS handshake on port 443. No HTTP, redirects or alternate ports. A replay is checked before DNS and again with a conditional write before dialing.
- Each account has **five started measurements per rolling 168 hours**. A failed handshake consumes a slot. An invalid proof does not. Additional pilot limits are ten measurements per hostname in 24 hours, 100 per UTC day and 2,000 per UTC month. The service also limits accepted origin requests to 1,000 per UTC day and 15,000 per UTC month, including invalid sign-ins.
- The private S3 record `private/quota-v1.json` contains keyed identifiers, timestamps and counts. Use conditional writes only. A missing, invalid or stopped record fails closed. Expire old hostname entries after one day, account entries after seven days and the inactive object after eight days. An expired ledger needs operator review before reopening. Never clear current quotas when rotating credentials.
- No cleartext domain, GitHub identity, OAuth credential, IP address or TLS report is written to the ledger. GitHub handles sign-in. AWS receives the hostname only for a deliberate online check. DNS and the target see the queries or connection needed for verification.

## Operations

Public activation requires a separate operating decision and review of the real sign-in, domain proof, alerts and shutdown. Quotas restrict work. They cannot guarantee a bill. Rejected requests may still incur costs and [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) can lag charges. AWS Budgets can notify the operator directly. A dedicated SNS topic can also pause testing automatically. Grant that topic permission to invoke only this function and set `QREADY_STOP_TOPIC` to its exact ARN. A top-level SNS notification sets the ledger's stop flag with a conditional write. A message embedded in an HTTP body cannot trigger this path. Stopping does not erase the counters. Reopening requires an operator decision. A stopped service may still be charged for rejection. For a full manual stop, set the function's reserved concurrency to zero and disable the viewer. Keep the local path available.

Run `go test -race ./...` at the repository root and again in this directory. The Playwright login test intercepts all routes. It uses no real GitHub credentials or AWS endpoints.
