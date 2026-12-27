# Roadmap

What I want to work on after 0.2.1, in this order. There are no dates, and the order changes when people need something else. The [milestones](https://github.com/ahmadnathanfirdaus/compose-typescript/milestones) hold the issues for each part, and the [board](https://github.com/users/ahmadnathanfirdaus/projects/3) shows what is being worked on. Tell me what you need in [Discussions](https://github.com/ahmadnathanfirdaus/compose-typescript/discussions).

## Next

**Small repairs.** The issues of [0.2.2](https://github.com/ahmadnathanfirdaus/compose-typescript/milestone/1). More that are small are marked ["good first issue"](https://github.com/ahmadnathanfirdaus/compose-typescript/labels/good%20first%20issue).

**Guides for people who come from elsewhere.** The page [Coming from Compose](https://ahmadnathanfirdaus.github.io/compose-typescript/docs/compose) gets a whole screen in Kotlin and in TypeScript next to each other. A new page does the same for React: hooks, effects, context, and what has no counterpart here.

**Skills that convert code.** Skills for AI assistants that convert a project screen by screen and say what cannot be converted. Jetpack Compose and React come first, then Vue, Svelte, Astro, and one for everything else.

**Online playground.** Write code in the browser, see the result next to it, and share it with a link. The code stays in the link and is not sent to a server.

**Gallery.** Projects that people made with compose-typescript. [Show yours](https://github.com/ahmadnathanfirdaus/compose-typescript/issues/14).

## After that

**Server and SEO.** Pages can already be rendered while building, for every request, or in the browser. Missing are:

- forms that post to a page and work without JavaScript, API routes, and middleware
- ready output for Vercel, Cloudflare, and Netlify
- a nonce for sites with a strict Content Security Policy
- a more complete sitemap, settings for robots.txt, RSS, pictures for shared links, and smaller images made by the build
- values in `localStorage`, `sessionStorage`, and IndexedDB as state
- signing in with a passkey

**Markdown renderer.** Turns Markdown into real composables, on the server too. Every element can be replaced, and text that arrives piece by piece is supported.

**WYSIWYG editor.** Without a look, and with the look of Compose UI and Compose Material. A saved text can be shown without the code of the editor.

## Later

**Speed.** First the tools to measure: a timeline in the developer panel, and a report of what each page downloads. An open benchmark next to React, Vue, and Solid, published also where we lose. Then islands: a page downloads JavaScript only for the parts that react.

**Composables inside other sites.** Use one as a custom element in a React app, in WordPress, or in plain HTML. This is also the first step to micro-frontends.

**Icons.** A set of our own, in a package of its own. An app downloads only the icons it uses.

**Viewers.** Showing PDF files, maps, and 3D models. The provider of a map is a setting: OpenStreetMap and Google Maps come first. Each viewer is separate and optional, so the framework stays small.

**1.0.** Names and options stop changing, after the components were tried on real phones, in Firefox and Safari, and with screen readers.

## Not planned

What belongs to Android or is done by the browser: `AndroidView`, window insets as an API, stylus handwriting, and `Recomposer`.

## How to help

- Try the components [on a real phone](https://github.com/ahmadnathanfirdaus/compose-typescript/issues/4) or [with a screen reader](https://github.com/ahmadnathanfirdaus/compose-typescript/issues/5). Nobody has done that yet, and no code is needed.
- Before you start on something from this page, write in its issue or open a discussion, so that we agree on how it should work. [CONTRIBUTING.md](https://github.com/ahmadnathanfirdaus/compose-typescript/blob/main/CONTRIBUTING.md) has the rest.
