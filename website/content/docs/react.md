---
title: Coming from React
description: The same screen in React and Compose TypeScript, and where familiar React ideas fit.
---
## One screen in both frameworks

Both versions start at zero and add one each time you press the button. Use the React example as an app component. For Compose TypeScript, use a project with Compose UI from [Getting started](/docs/getting-started) and replace `src/pages/index.ts`.

```text App.tsx
import { useState } from "react";

export default function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <p>Count: {count}</p>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        Add one
      </button>
    </div>
  );
}
```

```ts src/pages/index.ts
import { Column, mutableStateOf, remember } from "compose-typescript";
import { Button, Text } from "compose-typescript/ui";

const Counter = () => {
  const count = remember(() => mutableStateOf(0));

  Column(() => {
    Text(`Count: ${count.value}`, { as: "p" });
    Button({ onClick: () => count.value++ }, () => Text("Add one"));
  });
};
export default Counter;
```

`remember` keeps the state object across recompositions. A composable that reads `count.value` tracks that read. The click handler writes to the same `.value`, which schedules recomposition. Composables describe the page by calling other composables.

The Vite plugin finds composable calls by name. Use a capital letter for a composable such as `Counter`. A composable that returns a value normally starts with `remember` or ends in `AsState`. Call it by its name so the plugin can give the call a key. See [Composables](/docs/composables#how-it-finds-composables).

## Where familiar ideas fit

| In React | In Compose TypeScript |
|---|---|
| `useState` | `remember(() => mutableStateOf(initial))`. Read and write `.value`. |
| `useMemo` | `remember(key, () => calculate())` caches until the key changes. `derivedStateOf()` follows other state reads. |
| `useEffect` | `DisposableEffect(key, ...)` starts work that has cleanup. `LaunchedEffect(key, ...)` runs async work and provides an `AbortSignal`. |
| Context | `compositionLocalOf()` creates a value, `CompositionLocalProvider()` supplies it, and `.current` reads it. |
| `children` | A `() => void` content callback, often the last argument. Call it where its output belongs. |
| A list item's `key` prop | Wrap the item's call in `key(item.id, () => Item(item))` so remembered state follows that item. |
| `<Suspense>` | Async data uses `load()` or explicit loading state. For a code-split composable, `lazyComposable()` accepts a `placeholder`. |
| An error boundary | Use `ErrorBoundary({ fallback }, content)`. Its fallback gets the error and a retry function. [Errors](/docs/errors) explains which failures it catches. |
| `createPortal` | There is no general portal API. For an overlay, start with components such as `Dialog` or `DropdownMenu`, or render the content from an app-level overlay host. |

Read [State and effects](/docs/state), [Pages and data](/docs/pages), and [Rendering and code size](/docs/rendering#heavy-parts) for the lifecycle and loading details.

## When to stick with React

Keep React when an existing app depends on React components, framework conventions, or tools your team already knows. React is also a better fit when a library you need ships only a React integration. Compose TypeScript is an option for a new DOM-based app when your team wants the Compose style of state, layout, and content callbacks.
