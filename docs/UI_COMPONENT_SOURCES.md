# UI component sources

| Reference reviewed | Permission or license | NeuroTrace implementation |
| --- | --- | --- |
| [React Bits Aurora](https://reactbits.dev/backgrounds/aurora) | Repository MIT plus Commons Clause | Original CSS radial lighting with slow movement and a static reduced-motion state. |
| [React Bits Blur Text](https://reactbits.dev/text-animations/blur-text) | Repository MIT plus Commons Clause | A single headline reveal using Motion and the browser blur filter. |
| [React Bits Animated Content](https://reactbits.dev/animations/animated-content) | Repository MIT plus Commons Clause | Original section entrances triggered by viewport visibility. |
| [React Bits Spotlight](https://reactbits.dev/get-started/index) | Repository MIT plus Commons Clause | Original CSS pointer-position spotlight on the feature bento cards. |
| [21st.dev Bento Grid](https://21st.dev/community/components/aceternity/bento-grid/default) | Community listing reviewed. Original equivalent avoids dependence on redistribution terms. | Asymmetric CSS Grid with distinct CT, score, map, report and evaluation compositions. |
| [21st.dev File Upload](https://21st.dev/community/components/aceternity/file-upload/default) | Community listing reviewed. Original equivalent avoids dependence on redistribution terms. | Native file input and drag and drop with explicit validation, consent and preview. |
| [21st.dev sidebar](https://dev.21st.dev/@shadcn/components/sidebar) and [shadcn/ui sidebar](https://ui.shadcn.com/docs/components/sidebar) | shadcn/ui MIT | Original collapsible rail, mobile drawer and current-route treatment. |
| [Motion](https://motion.dev/) | MIT | Installed library for headline and stage transitions. |
| [Lucide](https://lucide.dev/) | ISC with MIT notices for upstream icons | Installed React icons. |
| [Inter](https://github.com/rsms/inter) and [Space Grotesk](https://github.com/floriankarsten/space-grotesk) | SIL Open Font License 1.1 | Locally bundled variable fonts via Fontsource. |

Source files for Aurora, Blur Text, Animated Content and Spotlight were inspected. Their current license permits application use with its stated conditions. NeuroTrace ships independently implemented effects. [React Bits repository](https://github.com/DavidHDev/react-bits) · [Current repository license](https://api.github.com/repos/DavidHDev/react-bits/license)

The brain mesh, branding, anatomical schematics, synthetic CT images and overlay illustrations are original project assets. `scripts/generate_illustrations.py` regenerates the raster teaching fixtures and hero mesh. The logo is authored SVG. The interface uses plain CSS tokens and TypeScript components, favoring a smaller local runtime and precise viewport control.

The landing-page anatomy render is a generated concept illustration. The connectome view uses the project-authored SVG. The analysis viewer and demo selectors use the bundled synthetic CT phantoms.
