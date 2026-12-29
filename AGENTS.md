<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Beranda reads through an authenticated server function and TanStack Query; existing RLS remains authoritative, and the full paginated transaction ledger is required for accurate balances.
- Weather uses Open-Meteo public forecasts and geocoding with device location requested after mount; no invented location or weather is shown when permission or connectivity fails.
- Accounts without a family use the existing create/join RPCs on Beranda; never create a family automatically or seed dashboard rows on page load.
- Use the shared on-demand query policy for application data; writes invalidate query prefixes and inactive cache expires to avoid repeated ledger downloads.
- Non-financial pages use scoped home queries without transactions; financial summaries are computed from the full ledger before limiting preview rows, so pagination cannot change balances.
- Transaction history uses authenticated, family-scoped server pagination with stable date/creation/id ordering and filters applied before pagination; this keeps old records searchable without an unbounded DOM.
- Calendar clock updates only for the current day in a visible tab; dispose timers and visibility listeners on unmount to avoid idle work.

- Cold opens restore a per-user localStorage snapshot of beranda/keuangan summary queries (marked stale, refreshed in background, cleared on sign-out); history pages are never snapshotted.
- Screen owns bottom navigation clearance using shared tab height, safe-area offset, and content-gap tokens; page wrappers must not add bottom padding, to prevent duplicate scroll space.
- Beranda shows compact per-group wallet carousels (WalletBoard) and navigates only from section title links; Keuangan uses the shared native-scroll wallet carousel; wallet deletion requires explicit cascade warning and a returned family-scoped deleted row before success, so RLS denials cannot appear successful.
- Transaction period bounds and validation share a browser-safe module; exports traverse the same authenticated filtered history pages so files include all matching rows without changing dashboard balances.
- Load document-generation libraries only on export, and offer a separate ready-file download click to preserve mobile browser user activation.
- Mount finance entry sheets only for their active mode and pass the shared membership and calculated balances; inactive forms must not render or access missing props.
