# Local Fonts (Not Redistributed)

`SFUIDisplay-Regular.otf` (`400`) and `SFUIDisplay-Black.otf` (`900`) are intentionally excluded from git because Apple's San Francisco fonts are proprietary and must not be redistributed in a public repository.

To re-render `../..` locally with HyperFrames:
1. Copy `SFUIDisplay-Regular.otf` and `SFUIDisplay-Black.otf` into this directory (or swap `@font-face` in `../../tools/build_ai_30s.py` to your local `SF-Pro` `.otf`/`.ttf` files).
2. Run `python ../../tools/build_ai_30s.py` and `hyperframes render`.
