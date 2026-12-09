# MPFB anatomical base pipeline

The Android application remains a GLB viewer. Nothing from MPFB is installed
or executed on the phone. Blender runs in Actions with a pinned source checkout
of https://github.com/makehumancommunity/mpfb2 at
`3dd4b202ab5c2f1ac47e391d89302e0258ca3803`.
MPFB code is GPL-3.0-or-later, bundled assets CC0-1.0; see upstream LICENSE.md,
LICENSE.CODE.md and LICENSE.ASSETS.md. The unmodified source is fetched at build
time, not vendored. `provenance.json` identifies the source of each generated base.

The `bogatyr-mpfb-body-v1` job creates a male anatomical study, imports MPFB's
163-bone default rig and original deformation weights, freezes construction
morphs, removes helper geometry, then exports:

- `body-mobile.glb`: first subdivision level, for initial phone testing.
- `body-detail.glb`: second subdivision level, denser close-up study.
- `body-fitting-guide.glb`: semi-transparent mobile body, opaque training shorts.
- `model.glb`: detailed body, same as detail export.
- `scene.blend`, render and report.

The neutral clay material is intentional, not a finished skin texture. Training
shorts are material regions, not a separate simulated garment. Eye assets, hair,
beard, bogatyr facial likeness and fitting the previous armor are not completed.
Do not superimpose old 11-bone equipment and call it compatible: the equipment
must be refitted and rebound to this skeleton.

Three clips test elbows, finger grip and a knee. They are simple axis rotations,
not production combat animations or proof that every facial bone deforms well.
Subdivision interpolates existing topology and weights, not sculpted pores.
Detailed mesh in first successful build: 214,050 vertices, 428,096 edges and
428,096 triangles. Source density is no longer constrained to 60k; this job has
an explicit 600k evaluated-edge budget, other jobs retain their own budgets.

The runner audits actual GLB JSON for >100 joints, JOINTS_0/WEIGHTS_0 and at least
three animation clips, plus BLEND for the fitting guide. `report.json` records
those results in `exports`. CPU render feedback is returned through two small
files on the current branch so Arena can inspect it despite restricted asset
hosts. Large GLB/.blend files stay in Releases. In APK v1.2 refresh the cloud
catalog, select the anatomical job and open body-mobile first. No WSS is needed.

Cloud exports and offline checks are not a physical Android performance test.
A failed device load, frame-rate issue or deformation defect needs separate
investigation. The next artistic stage is face/hair and armor fit, not blindly
increasing subdivision.
