# Login pets: detailed original character artwork

The November 26 request keeps the peeking cats and dogs on the sign-in card and
asks for more detailed character art and free resources. The subsequent correction
explicitly rejects emoji packs and corporate-looking artwork. Do not substitute
Fluent Emoji or another generic emoji set for these pets.

## References and free resources

- pzUH, [Cat and Dog free sprites](https://www.gameart2d.com/cat-and-dog-free-sprites.html), also published on [the artist's itch.io page](https://pzuh.itch.io/free-cat-and-dog-sprites).
- The artist's [free-assets licence](https://www.gameart2d.com/license.html) identifies Freebies as CC0/public domain, with commercial use and modification allowed. Checked November 26, 2026.
- The downloaded pack contains separate PNG animation frames; useful for standalone game-style pet characters. It is not a layered login-eye rig.
- [AnimatedBengal](https://github.com/ketchupkungen/AnimatedBengal) is an independent GitHub interaction/illustration reference with separated head, eyes and nose. Its inspected repository did not establish an explicit artwork licence, so its assets and code were not copied or presented as licensed reusable artwork.

Discovery used Agent Reach with OpenCLI search and direct page reads. Inspected
the actual pzUH sheet and Bengal demo, rather than relying on search snippets.
Official source and licence were cross-checked with the web reader. These are
historical resources assessed for task fit, not newly published illustrations.
Local research captures and downloaded free pack: `.local/public-jiggicons-20261126/`.

## Implementation

`LoginPetFace.tsx` owns original, editable SVG animals: distinct fur tufts and
patches, recessed ears, layered irises and catchlights, fuller muzzles, whisker
roots, noses, tongues, collars and tags. `LoginCharacters` retains the nine named
characters and their gaze, keyboard controls, password-facing/eyes-closed state,
loading/error moods and reduced-motion path. Paws have matching shading, toe
creases and highlights. Slightly tighter spacing makes facial details more
readable while keeping all nine animals within the existing card.

The free sprite sheet informs expressive animal proportions and facial detail;
no third-party drawing is embedded into the live SVG. This preserves the
original interactive eye layers. The rejected corporate emoji reference is not
shipped. No package or external runtime added.

Acceptance: inspect desktop/phone at actual size; all nine characters visible;
paws stay at card edge; pupils track input; typing/private/error/loading states
remain distinct; keyboard/touch controls and reduced motion work; no ID collisions
or horizontal overflow. Verify the rebuilt localhost:3000 login, not only a fixture.
