# Traveler mesh

This is a real 3D mesh asset, made locally in Blender 4.5.14. It is not a photograph, a billboard, an image-to-3D generation result, or a historical reconstruction of Li Bai.

- Anatomical face, ears, neck and hands: Blender Studio / community **Human Base Meshes v1.4.1**, CC0. Official catalog: https://www.blender.org/download/demo-files/ ; official archive: https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip . Retrieved 2026-11-28.
- The fitted scalp, tied hair, seated linen robe, crossed lapels, waist sash, sleeves and slippers are original locally modeled additions. The cloth is a smooth mesh with physical folds; its surface uses this project's generated grey linen texture `materials/linen-source.png`.
- The visual reference is the user's selected first concept still. The room and character are fictional poetic interpretation, not evidence of the poet's appearance, room or exact circumstances.
- No paid 3D service or new external generation task was used.

## Runtime contract

- `traveler.glb` is the browser copy; all texture data is embedded.
- The local development copy keeps `traveler-source.blend`, `source/build-traveler.py` and the original CC0 library archive for editing and reproduction. These author files are not included in the static website publication; the runtime GLB and its provenance are retained.
- glTF axes are Y up. The character faces **negative Z**. Root `Traveler` has no required correction transform.
- The robe is shaped around a seat approximately **0.52 metres** above the local floor. Place the GLB root on the room floor, then align the bed to the seated garment. Approximate head top is **1.49 metres**.
- Animate the named local node `HeadPivot`, located at `[0, 1.22, 0]`. Positive local X rotation raises the face; negative local X lowers it. Suggested gentle range: `+0.31` to `-0.40` radians. Hair and eyes follow this node.
- The mesh is not a full skeletal animation rig. The torso, arms and hands are a fixed seated pose. The current story needs head movement and camera movement; breathing can use a subtle parent transform. Larger gestures require a proper rig and garment deformation.
- Main material names: `TravelerSkin`, `TravelerHair`, `TravelerLinen`, `TravelerCollar`, `TravelerSash`, `TravelerClothSlippers`.

## Review evidence and limits

The `traveler-review-{front,side,back,lookup,lookdown}.png` files are Blender studio-light renders of the actual mesh. They are separate from the app and are not the final scene. The original source is licensed CC0; this derived asset retains that unrestricted asset intent.

The neutral renders show a credible anatomical head and hands, continuous robe surfaces, a seated silhouette, a real back and a movable head. They also show that skin and hair remain simpler than the photographic concept. Keep the requested night-time three-quarter rear composition and assess it under the app's actual moonlight; these studio renders alone do not establish visual acceptance. Browser lighting, material export, surface intersections, composition and motion still need end-to-end review.
