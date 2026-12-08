<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## LocalShore continuity

Read `AI_CONTEXT/README.md` before starting work, then the relevant handover and progress files. Keep verified facts separate from source-only findings and assumptions. Update the handover and progress record after material work so another AI account can continue from repository state alone.

The shopper website lives in `src/`; the independent native app lives in `apps/mobile/`. Do not modify website source, Supabase schema, production infrastructure, or payment infrastructure without the user's explicit approval. Do not commit environment files or disclose privileged credentials. Preserve prior audit findings in `apps/mobile/PROGRESS.md`. The user's current gate is mobile UI review: do not implement further commerce features until the user approves the initial mobile design direction.
