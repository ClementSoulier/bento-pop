// Mon Bento Pop 2.5 · le noyau de la collection, sans dépendance (ni React, ni DOM).
// Le même code sert l'app (composants du système), le back-office, le site, l'écran du stand et le PDF d'impression.
// Les pictogrammes viennent de Phosphor (MIT) ; les dégradés « art » ne servent qu'aux maquettes, à la place des photos.

/** Dégradés abstraits des maquettes (prop art) : jamais d'affiche ni de photo réelle dans les maquettes. */
export const ART = {
  dusk: "radial-gradient(60% 70% at 28% 30%, #f6b26b 0%, transparent 60%), radial-gradient(55% 60% at 78% 62%, #8e4a9e 0%, transparent 62%), linear-gradient(160deg, #3b2346, #120c18)",
  ocean: "radial-gradient(60% 60% at 70% 25%, #a8e6f0 0%, transparent 55%), radial-gradient(70% 70% at 20% 80%, #1d5f8a 0%, transparent 65%), linear-gradient(180deg, #2a7fb0, #0b2236)",
  forest: "radial-gradient(55% 55% at 30% 35%, #c9e08f 0%, transparent 55%), radial-gradient(70% 70% at 75% 75%, #2c5b33 0%, transparent 65%), linear-gradient(170deg, #4d7d3e, #0f2414)",
  neon: "radial-gradient(45% 50% at 70% 30%, #ff5fa2 0%, transparent 55%), radial-gradient(55% 55% at 25% 70%, #3c7bff 0%, transparent 60%), linear-gradient(180deg, #23123f, #08050f)",
  sunset: "radial-gradient(60% 50% at 50% 70%, #ffcf6b 0%, transparent 60%), radial-gradient(70% 60% at 20% 20%, #ff7a59 0%, transparent 60%), linear-gradient(180deg, #c2465b, #3b1626)",
  stage: "radial-gradient(30% 70% at 50% 0%, #fff1c2 0%, transparent 65%), radial-gradient(60% 50% at 50% 100%, #b5462f 0%, transparent 70%), linear-gradient(180deg, #2b1a14, #0c0806)",
  city: "radial-gradient(40% 40% at 75% 25%, #ffd8a8 0%, transparent 55%), linear-gradient(100deg, transparent 0 18%, rgba(0,0,0,.25) 18% 22%, transparent 22% 48%, rgba(0,0,0,.3) 48% 53%, transparent 53%), linear-gradient(180deg, #6d87a8, #1b2433)",
  studio: "radial-gradient(50% 55% at 40% 40%, #f0c9a0 0%, transparent 60%), radial-gradient(60% 60% at 80% 80%, #3a2f5c 0%, transparent 65%), linear-gradient(170deg, #5b4a3f, #141016)",
  night: "radial-gradient(35% 35% at 70% 30%, #e8f0ff 0%, transparent 50%), radial-gradient(70% 70% at 30% 75%, #263a7a 0%, transparent 70%), linear-gradient(180deg, #121a3a, #05070f)",
  meadow: "radial-gradient(70% 45% at 50% 20%, #d6f0ff 0%, transparent 60%), radial-gradient(80% 50% at 50% 95%, #7fae4f 0%, transparent 70%), linear-gradient(180deg, #8cc7e8, #3e6b2a)",
};

/** Pictogrammes Phosphor (MIT), par « nom/graisse ». */
export const PICTO = {
  "sticker/bold": "<path d=\"M168,28H88A60.07,60.07,0,0,0,28,88v80a60.07,60.07,0,0,0,60,60h48a11.9,11.9,0,0,0,3.79-.62c27.63-9.21,78.38-60,87.59-87.59A11.9,11.9,0,0,0,228,136V88A60.07,60.07,0,0,0,168,28ZM52,168V88A36,36,0,0,1,88,52h80a36,36,0,0,1,36,36v36H184a60.07,60.07,0,0,0-60,60v20H88A36,36,0,0,1,52,168Zm96,27.63V184a36,36,0,0,1,36-36h11.63C184,164.11,164.11,184,148,195.63Z\"/>",
  "sticker/fill": "<path d=\"M168,32H88A56.06,56.06,0,0,0,32,88v80a56.06,56.06,0,0,0,56,56h48a8.07,8.07,0,0,0,2.53-.41c26.23-8.75,76.31-58.83,85.06-85.06A8.07,8.07,0,0,0,224,136V88A56.06,56.06,0,0,0,168,32ZM136,207.42V176a40,40,0,0,1,40-40h31.42C198.16,157.55,157.55,198.16,136,207.42Z\"/>",
  "ticket/bold": "<path d=\"M232,108a12,12,0,0,0,12-12V64a20,20,0,0,0-20-20H32A20,20,0,0,0,12,64V96a12,12,0,0,0,12,12,20,20,0,0,1,0,40,12,12,0,0,0-12,12v32a20,20,0,0,0,20,20H224a20,20,0,0,0,20-20V160a12,12,0,0,0-12-12,20,20,0,0,1,0-40ZM36,170.34a44,44,0,0,0,0-84.68V68H88V188H36Zm184,0V188H112V68H220V85.66a44,44,0,0,0,0,84.68Z\"/>",
  "calendar-blank/fill": "<path d=\"M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,48H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z\"/>",
  "calendar-star/fill": "<path d=\"M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,64V56a8,8,0,0,1,16,0v8a8,8,0,0,1-16,0Zm106.55,60.7-24.46,20.19L161.55,175a4,4,0,0,1-1.49,4.17,4.05,4.05,0,0,1-2.39.79,4,4,0,0,1-2-.55L128,163.18l-27.64,16.27A4,4,0,0,1,94.45,175l7.46-30.15L77.45,124.7a4,4,0,0,1,2.24-7.08l32.24-2.49,12.4-28.71a4,4,0,0,1,7.34,0l12.4,28.71,32.24,2.49a4,4,0,0,1,2.24,7.08ZM184,64a8,8,0,0,1-16,0V56a8,8,0,0,1,16,0Z\"/>",
  "trophy/fill": "<path d=\"M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z\"/>",
  "star/fill": "<path d=\"M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z\"/>",
  "hand-tap/bold": "<path d=\"M228,156v36c0,13.85-1.63,26.52-4.58,35.68a12,12,0,1,1-22.84-7.36c2.14-6.65,3.42-17.24,3.42-28.32V156a8,8,0,0,0-16,0v4a12,12,0,0,1-24,0V140a8,8,0,0,0-16,0v12a12,12,0,0,1-24,0V84a8,8,0,0,0-16,0V192a12,12,0,0,1-22.18,6.34l-18.68-30-.21-.34A8,8,0,0,0,53,175.92L78.27,217.8a12,12,0,0,1-20.56,12.39l-25.31-42-.12-.2A32,32,0,0,1,84,150.83V84a32,32,0,0,1,64,0v25a32,32,0,0,1,36.78,17A32,32,0,0,1,228,156ZM56,96A12,12,0,0,0,68,84a48,48,0,0,1,96,0,12,12,0,0,0,24,0A72,72,0,0,0,44,84,12,12,0,0,0,56,96Z\"/>",
  "qr-code/bold": "<path d=\"M100,36H56A20,20,0,0,0,36,56v44a20,20,0,0,0,20,20h44a20,20,0,0,0,20-20V56A20,20,0,0,0,100,36ZM96,96H60V60H96Zm4,40H56a20,20,0,0,0-20,20v44a20,20,0,0,0,20,20h44a20,20,0,0,0,20-20V156A20,20,0,0,0,100,136Zm-4,60H60V160H96ZM200,36H156a20,20,0,0,0-20,20v44a20,20,0,0,0,20,20h44a20,20,0,0,0,20-20V56A20,20,0,0,0,200,36Zm-4,60H160V60h36Zm-60,76V148a12,12,0,0,1,24,0v24a12,12,0,0,1-24,0Zm84-8a12,12,0,0,1-12,12H196v32a12,12,0,0,1-12,12H148a12,12,0,0,1,0-24h24V148a12,12,0,0,1,24,0v4h12A12,12,0,0,1,220,164Z\"/>",
  "seal-check/fill": "<path d=\"M225.86,102.82c-3.77-3.94-7.67-8-9.14-11.57-1.36-3.27-1.44-8.69-1.52-13.94-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52-3.56-1.47-7.63-5.37-11.57-9.14C146.28,23.51,138.44,16,128,16s-18.27,7.51-25.18,14.14c-3.94,3.77-8,7.67-11.57,9.14C88,40.64,82.56,40.72,77.31,40.8c-9.76.15-20.82.31-28.51,8S41,67.55,40.8,77.31c-.08,5.25-.16,10.67-1.52,13.94-1.47,3.56-5.37,7.63-9.14,11.57C23.51,109.72,16,117.56,16,128s7.51,18.27,14.14,25.18c3.77,3.94,7.67,8,9.14,11.57,1.36,3.27,1.44,8.69,1.52,13.94.15,9.76.31,20.82,8,28.51s18.75,7.85,28.51,8c5.25.08,10.67.16,13.94,1.52,3.56,1.47,7.63,5.37,11.57,9.14C109.72,232.49,117.56,240,128,240s18.27-7.51,25.18-14.14c3.94-3.77,8-7.67,11.57-9.14,3.27-1.36,8.69-1.44,13.94-1.52,9.76-.15,20.82-.31,28.51-8s7.85-18.75,8-28.51c.08-5.25.16-10.67,1.52-13.94,1.47-3.56,5.37-7.63,9.14-11.57C232.49,146.28,240,138.44,240,128S232.49,109.73,225.86,102.82Zm-52.2,6.84-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z\"/>",
  "arrows-clockwise/bold": "<path d=\"M228,48V96a12,12,0,0,1-12,12H168a12,12,0,0,1,0-24h19l-7.8-7.8a75.55,75.55,0,0,0-53.32-22.26h-.43A75.49,75.49,0,0,0,72.39,75.57,12,12,0,1,1,55.61,58.41a99.38,99.38,0,0,1,69.87-28.47H126A99.42,99.42,0,0,1,196.2,59.23L204,67V48a12,12,0,0,1,24,0ZM183.61,180.43a75.49,75.49,0,0,1-53.09,21.63h-.43A75.55,75.55,0,0,1,76.77,179.8L69,172H88a12,12,0,0,0,0-24H40a12,12,0,0,0-12,12v48a12,12,0,0,0,24,0V189l7.8,7.8A99.42,99.42,0,0,0,130,226.06h.56a99.38,99.38,0,0,0,69.87-28.47,12,12,0,0,0-16.78-17.16Z\"/>",
  "arrow-counter-clockwise/bold": "<path d=\"M228,128a100,100,0,0,1-98.66,100H128a99.39,99.39,0,0,1-68.62-27.29,12,12,0,0,1,16.48-17.45,76,76,0,1,0-1.57-109c-.13.13-.25.25-.39.37L54.89,92H72a12,12,0,0,1,0,24H24a12,12,0,0,1-12-12V56a12,12,0,0,1,24,0V76.72L57.48,57.06A100,100,0,0,1,228,128Z\"/>",
  "arrows-left-right/bold": "<path d=\"M216.49,184.49l-32,32a12,12,0,0,1-17-17L179,188H48a12,12,0,0,1,0-24H179l-11.52-11.51a12,12,0,0,1,17-17l32,32A12,12,0,0,1,216.49,184.49Zm-145-64a12,12,0,0,0,17-17L77,92H208a12,12,0,0,0,0-24H77L88.49,56.49a12,12,0,0,0-17-17l-32,32a12,12,0,0,0,0,17Z\"/>",
  "clock/bold": "<path d=\"M128,20A108,108,0,1,0,236,128,108.12,108.12,0,0,0,128,20Zm0,192a84,84,0,1,1,84-84A84.09,84.09,0,0,1,128,212Zm68-84a12,12,0,0,1-12,12H128a12,12,0,0,1-12-12V72a12,12,0,0,1,24,0v44h44A12,12,0,0,1,196,128Z\"/>",
  "hourglass-medium/bold": "<path d=\"M204,75.64V40a20,20,0,0,0-20-20H72A20,20,0,0,0,52,40V76a20.1,20.1,0,0,0,8,16l48,36L60,164a20.1,20.1,0,0,0-8,16v36a20,20,0,0,0,20,20H184a20,20,0,0,0,20-20V180.36a20.13,20.13,0,0,0-7.94-16L147.9,128l48.16-36.4A20.13,20.13,0,0,0,204,75.64ZM180,44V72H76V44Zm-52,69L105.33,96h45.1Zm52,99H76V182l40-30v16a12,12,0,0,0,24,0V152.11l40,30.24Z\"/>",
  "camera/bold": "<path d=\"M208,52H182.42L170,33.34A12,12,0,0,0,160,28H96a12,12,0,0,0-10,5.34L73.57,52H48A28,28,0,0,0,20,80V192a28,28,0,0,0,28,28H208a28,28,0,0,0,28-28V80A28,28,0,0,0,208,52Zm4,140a4,4,0,0,1-4,4H48a4,4,0,0,1-4-4V80a4,4,0,0,1,4-4H80a12,12,0,0,0,10-5.34L102.42,52h51.15L166,70.66A12,12,0,0,0,176,76h32a4,4,0,0,1,4,4ZM128,84a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,84Zm0,72a24,24,0,1,1,24-24A24,24,0,0,1,128,156Z\"/>",
  "link/bold": "<path d=\"M117.18,188.74a12,12,0,0,1,0,17l-5.12,5.12A58.26,58.26,0,0,1,70.6,228h0A58.62,58.62,0,0,1,29.14,127.92L63.89,93.17a58.64,58.64,0,0,1,98.56,28.11,12,12,0,1,1-23.37,5.44,34.65,34.65,0,0,0-58.22-16.58L46.11,144.89A34.62,34.62,0,0,0,70.57,204h0a34.41,34.41,0,0,0,24.49-10.14l5.11-5.12A12,12,0,0,1,117.18,188.74ZM226.83,45.17a58.65,58.65,0,0,0-82.93,0l-5.11,5.11a12,12,0,0,0,17,17l5.12-5.12a34.63,34.63,0,1,1,49,49L175.1,145.86A34.39,34.39,0,0,1,150.61,156h0a34.63,34.63,0,0,1-33.69-26.72,12,12,0,0,0-23.38,5.44A58.64,58.64,0,0,0,150.56,180h.05a58.28,58.28,0,0,0,41.47-17.17l34.75-34.75a58.62,58.62,0,0,0,0-82.91Z\"/>",
  "gift/fill": "<path d=\"M216,72H180.92c.39-.33.79-.65,1.17-1A29.53,29.53,0,0,0,192,49.57,32.62,32.62,0,0,0,158.44,16,29.53,29.53,0,0,0,137,25.91a54.94,54.94,0,0,0-9,14.48,54.94,54.94,0,0,0-9-14.48A29.53,29.53,0,0,0,97.56,16,32.62,32.62,0,0,0,64,49.57,29.53,29.53,0,0,0,73.91,71c.38.33.78.65,1.17,1H40A16,16,0,0,0,24,88v32a16,16,0,0,0,16,16v64a16,16,0,0,0,16,16h60a4,4,0,0,0,4-4V120H40V88h80v32h16V88h80v32H136v92a4,4,0,0,0,4,4h60a16,16,0,0,0,16-16V136a16,16,0,0,0,16-16V88A16,16,0,0,0,216,72ZM84.51,59a13.69,13.69,0,0,1-4.5-10A16.62,16.62,0,0,1,96.59,32h.49a13.69,13.69,0,0,1,10,4.5c8.39,9.48,11.35,25.2,12.39,34.92C109.71,70.39,94,67.43,84.51,59Zm87,0c-9.49,8.4-25.24,11.36-35,12.4C137.7,60.89,141,45.5,149,36.51a13.69,13.69,0,0,1,10-4.5h.49A16.62,16.62,0,0,1,176,49.08,13.69,13.69,0,0,1,171.49,59Z\"/>",
  "circle/fill": "<path d=\"M232,128A104,104,0,1,1,128,24,104.13,104.13,0,0,1,232,128Z\"/>",
  "diamond/fill": "<path d=\"M240,128a15.85,15.85,0,0,1-4.67,11.28l-96.05,96.06a16,16,0,0,1-22.56,0h0l-96-96.06a16,16,0,0,1,0-22.56l96.05-96.06a16,16,0,0,1,22.56,0l96.05,96.06A15.85,15.85,0,0,1,240,128Z\"/>",
  "sparkle/fill": "<path d=\"M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z\"/>",
  "crown-simple/fill": "<path d=\"M239.75,90.81c0,.11,0,.21-.07.32L217,195a16,16,0,0,1-15.72,13H54.71A16,16,0,0,1,39,195L16.32,91.13c0-.11-.05-.21-.07-.32A16,16,0,0,1,44,77.39l33.67,36.29,35.8-80.29a1,1,0,0,0,0-.1,16,16,0,0,1,29.06,0,1,1,0,0,0,0,.1l35.8,80.29L212,77.39a16,16,0,0,1,27.71,13.42Z\"/>",
  "lock-simple/fill": "<path d=\"M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96Z\"/>",
  "eye/bold": "<path d=\"M251,123.13c-.37-.81-9.13-20.26-28.48-39.61C196.63,57.67,164,44,128,44S59.37,57.67,33.51,83.52C14.16,102.87,5.4,122.32,5,123.13a12.08,12.08,0,0,0,0,9.75c.37.82,9.13,20.26,28.49,39.61C59.37,198.34,92,212,128,212s68.63-13.66,94.48-39.51c19.36-19.35,28.12-38.79,28.49-39.61A12.08,12.08,0,0,0,251,123.13Zm-46.06,33C183.47,177.27,157.59,188,128,188s-55.47-10.73-76.91-31.88A130.36,130.36,0,0,1,29.52,128,130.45,130.45,0,0,1,51.09,99.89C72.54,78.73,98.41,68,128,68s55.46,10.73,76.91,31.89A130.36,130.36,0,0,1,226.48,128,130.45,130.45,0,0,1,204.91,156.12ZM128,84a44,44,0,1,0,44,44A44.05,44.05,0,0,0,128,84Zm0,64a20,20,0,1,1,20-20A20,20,0,0,1,128,148Z\"/>",
  "cards/fill": "<path d=\"M200,88V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V88A16,16,0,0,1,40,72H184A16,16,0,0,1,200,88Zm16-48H64a8,8,0,0,0,0,16H216V176a8,8,0,0,0,16,0V56A16,16,0,0,0,216,40Z\"/>",
  "confetti/fill": "<path d=\"M111.49,52.63a15.8,15.8,0,0,0-26,5.77L33,202.78A15.83,15.83,0,0,0,47.76,224a16,16,0,0,0,5.46-1l144.37-52.5a15.8,15.8,0,0,0,5.78-26ZM65.14,161.13l19.2-52.79,63.32,63.32-52.8,19.2ZM160,72a37.8,37.8,0,0,1,3.84-15.58C169.14,45.83,179.14,40,192,40c6.7,0,11-2.29,13.65-7.21A22,22,0,0,0,208,23.94,8,8,0,0,1,224,24c0,12.86-8.52,32-32,32-6.7,0-11,2.29-13.65,7.21A22,22,0,0,0,176,72.06,8,8,0,0,1,160,72ZM136,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm101.66,82.34a8,8,0,1,1-11.32,11.31l-16-16a8,8,0,0,1,11.32-11.32Zm4.87-42.75-24,8a8,8,0,0,1-5.06-15.18l24-8a8,8,0,0,1,5.06,15.18Z\"/>",
  "caret-right/bold": "<path d=\"M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z\"/>",
};

/** Échappe un texte pour du HTML (contenu et attributs). */
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Un pictogramme en SVG, à la couleur du texte : picto('sticker/fill', 20). */
export function picto(name, size) {
  const k = PICTO[name] ? name : PICTO[name + '/fill'] ? name + '/fill' : PICTO[name + '/bold'] ? name + '/bold' : null;
  if (!k) return '';
  const sz = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"${sz}>${PICTO[k]}</svg>`;
}

/** Les quatre raretés (D5, D13) : un nom et un pictogramme, jamais la couleur seule. */
export const RARETES = {
  courante: { label: 'Courante', picto: 'circle/fill' },
  rare: { label: 'Rare', picto: 'diamond/fill' },
  brillante: { label: 'Brillante', picto: 'sparkle/fill' },
  legendaire: { label: 'Légendaire', picto: 'crown-simple/fill' },
};

/** Les chances d'une capsule tirée au hasard (D17), fixées dans le code : semaine et succès, la même table. Jamais de légendaire. */
export const CHANCES = [['courante', 85], ['rare', 12], ['brillante', 3]];

/** Les sept teintes du garde-manger que le cadre accepte (§12.2). */
export const TEINTES = ['yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi'];

/** Les dispositions E1 (D15) : des rangées de vignettes entières. [nombre de vignettes de la rangée, largeur en sixièmes]. */
export const DISPOSITIONS = {
  1: [[1, 3]], 2: [[2, 3]], 3: [[3, 2]], 4: [[2, 3], [2, 3]], 5: [[3, 2], [2, 2]], 6: [[3, 2], [3, 2]],
  7: [[2, 2], [3, 2], [2, 2]], 8: [[3, 2], [2, 2], [3, 2]], 9: [[3, 2], [3, 2], [3, 2]],
};

const nb = (v, d) => (v == null || v === '' || isNaN(Number(v)) ? d : Number(v));
const r2 = (x) => Math.round(x * 1000) / 1000;
export const rarete = (r) => (RARETES[r] ? r : 'courante');
export const teinte = (t) => (TEINTES.includes(t) ? t : 'yolk');

/** « Les Popys », 5, 9 → « 5 sur 9 » ; l'exemplaire « 37/200 » → « exemplaire 37 sur 200 ». */
function serialText(serial) {
  const m = String(serial || '').match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  return m ? { n: m[1], total: m[2] } : null;
}

/** Ce que lit le lecteur d'écran (§9) : nom, série, numéro, rareté, et « pas encore obtenue ». */
export function vignetteLabel(v = {}, o = {}) {
  const R = RARETES[rarete(v.rarity)].label.toLowerCase();
  if (o.side === 'dos') return `Vignette de la série ${v.series || ''}, ${R}`;
  if (o.side === 'code') return `Verso de la carte ${v.series || ''}${v.serial ? `, exemplaire ${v.serial.replace('/', ' sur ')}` : ''}, code ${String(v.code || '').split('').join(' ')}`;
  const parts = [v.name || 'Vignette'];
  if (v.series) parts.push(v.series);
  if (v.number != null && v.total != null) parts.push(`${v.number} sur ${v.total}`);
  parts.push(R);
  const s = serialText(v.serial);
  if (s && !o.empty) parts.push(`exemplaire ${s.n} sur ${s.total}`);
  if (o.empty) {
    parts.push('pas encore obtenue');
    if (v.provenance) parts.push(v.provenance);
  } else if (nb(o.count, 1) > 1) parts.push(`${nb(o.count, 1)} exemplaires`);
  if (o.isNew && !o.empty) parts.push('nouvelle');
  if (o.side === 'verso' && v.back) parts.push(`au dos : ${v.back}`);
  return parts.join(', ');
}

const defaultPopySrc = (mood) => `popy-${mood}.png`;

function artPair(a) {
  if (Array.isArray(a)) return [a[0] || 'studio', a[1] || 'dusk'];
  if (typeof a === 'string' && a.includes('/')) return a.split('/');
  return ['studio', a || 'dusk'];
}

/** Le contenu de la fenêtre : une Popy, une photo détourée, une image 16:9 ou une réplique (§12.2). */
function contentHTML(v, o, empty) {
  const k = v.kind || 'popy';
  const mask = (src) => `-webkit-mask-image: url(&quot;${esc(src)}&quot;); mask-image: url(&quot;${esc(src)}&quot;);`;
  if (k === 'popy') {
    const src = (o.popySrc || defaultPopySrc)(v.mood || 'content');
    if (empty) return `<span class="mbp-vg__popy mbp-vg__sil" style="${mask(src)}"></span>`;
    return `<span class="mbp-vg__popy"><img src="${esc(src)}" alt="" draggable="false"></span>`;
  }
  if (k === 'photo') {
    if (v.src) {
      if (empty) return `<span class="mbp-vg__cutout mbp-vg__sil" style="${mask(v.src)}"></span>`;
      return `<span class="mbp-vg__cutout"><img src="${esc(v.src)}" alt="" draggable="false"></span>`;
    }
    const [hd, bd] = artPair(v.art);
    const bg = (n) => (empty ? '' : ` style="background: ${esc(ART[n] || ART.dusk)}; background-size: cover;"`);
    return `<span class="mbp-vg__bust"><i class="b"${bg(bd)}></i><i class="h"${bg(hd)}></i></span>`;
  }
  if (k === 'image') {
    const img = v.src && !empty ? `<img src="${esc(v.src)}" alt="" draggable="false">` : '';
    const style = !v.src && !empty ? ` style="background: ${esc(ART[v.art] || ART.stage)}; background-size: cover;"` : '';
    let badges = '';
    if (!empty && v.ep) badges += `<span class="mbp-vg__ep">${esc(v.ep)}</span>`;
    if (!empty && v.duration) badges += `<span class="mbp-vg__dur">${esc(v.duration)}</span>`;
    return `<span class="mbp-vg__screen"${style}>${img}${badges}</span>`;
  }
  if (k === 'quote') {
    if (empty) return '<span class="mbp-vg__qmark">«</span>';
    return `<span class="mbp-vg__qmark">«</span><span class="mbp-vg__quote"><span class="mbp-vg__qtext">${esc(v.quote)}</span>`
      + (v.quoteMeta ? `<span class="mbp-vg__qmeta">${esc(v.quoteMeta)}</span>` : '') + '</span>';
  }
  return '';
}

/** La pastille de rareté (C1) : pictogramme et mot. */
export function pillHTML(r, o = {}) {
  const R = RARETES[rarete(r)];
  return `<span class="mbp-vg__pill${o.flow ? ' mbp-vg__pill--flow' : ''}">${picto(R.picto)}<span>${esc(R.label)}</span></span>`;
}

function brandHTML(o) {
  return `<span class="mbp-vg__brand">${o.logoSrc ? `<img class="mbp-vg__logo" src="${esc(o.logoSrc)}" alt="">` : '<span class="mbp-vg__word">Bento Pop</span>'}</span>`;
}

/**
 * Une vignette, en HTML.
 * v : { kind: 'popy'|'photo'|'image'|'quote', mood, src, art, ep, duration, quote, quoteMeta,
 *       name, series, number, total, rarity, tint, back, provenance, serial }
 * o : { side: 'recto'|'verso'|'dos', width (pt), u (pt par mm), size: 'm'|'s', empty, count, isNew, static,
 *       tag: 'span'|'button'|'div', hidden, label, popySrc(mood), logoSrc, print, className, style }
 */
export function vignetteHTML(v = {}, o = {}) {
  const side = ['verso', 'dos', 'code'].includes(o.side) ? o.side : 'recto';
  const r = rarete(v.rarity);
  const t = teinte(v.tint);
  const empty = !!o.empty && side === 'recto';
  const size = o.size === 's' ? 's' : 'm';
  const u = o.print ? '1mm' : `${r2(nb(o.u, 0) || nb(o.width, 189) / 63)}px`;
  const tag = ['button', 'div'].includes(o.tag) ? o.tag : 'span';
  const a = [`class="mbp-vg${o.className ? ' ' + esc(o.className) : ''}"`, `data-rarity="${r}"`, `data-tint="${t}"`, `data-side="${side}"`, `data-size="${size}"`];
  if (empty) a.push('data-empty=""');
  if (o.static) a.push('data-static=""');
  if (o.print) a.push('data-print=""');
  a.push(`style="--u: ${u};${o.style ? ' ' + esc(o.style) : ''}"`);
  const label = o.label != null ? o.label : vignetteLabel(v, { side, empty, count: o.count, isNew: o.isNew });
  if (tag === 'button') a.unshift('type="button"');
  if (o.hidden) a.push('aria-hidden="true"');
  else if (tag === 'button') a.push(`aria-label="${esc(label)}"`);
  else a.push(`role="img" aria-label="${esc(label)}"`);
  const glint = r === 'brillante' && !empty ? '<span class="mbp-vg__glint"></span>' : '';
  let inner = '';
  if (side === 'recto') {
    const ghost = empty && v.number != null ? `<span class="mbp-vg__ghost">${esc(v.number)}</span>` : '';
    const num = v.number != null && v.total != null ? ` · ${esc(v.number)}/${esc(v.total)}` : '';
    const ev = !empty && (v.eventLogo || v.eventName)
      ? `<span class="mbp-vg__event">${v.eventLogo ? `<img src="${esc(v.eventLogo)}" alt="">` : esc(v.eventName)}</span>` : '';
    inner = `<span class="mbp-vg__art"><span class="mbp-vg__stage">${contentHTML(v, o, empty)}</span>${pillHTML(r)}${ev}${ghost}${glint}</span>`
      + `<span class="mbp-vg__label"><span class="mbp-vg__series">${esc(v.series)}${num}</span>`
      + (empty ? `<span class="mbp-vg__prov">${esc(v.provenance || 'Pas encore obtenue')}</span>` : `<span class="mbp-vg__name">${esc(v.name)}</span>`)
      + '</span>';
    const s = serialText(v.serial);
    if (r === 'legendaire' && s && !empty) inner += `<span class="mbp-vg__stamp"><b>${esc(s.n)}</b><i>/${esc(s.total)}</i></span>`;
  } else if (side === 'verso') {
    const s = serialText(v.serial);
    const num = v.number != null && v.total != null ? `<span class="mbp-vg__pmeta">N°\u00a0${esc(v.number)} sur ${esc(v.total)}</span>` : '';
    const ex = s && r === 'legendaire' ? `<span class="mbp-vg__pmeta">Exemplaire ${esc(s.n)} sur ${esc(s.total)}</span>` : '';
    inner = `<span class="mbp-vg__panel"><span class="mbp-vg__head"><span class="mbp-vg__ptitle">${esc(v.series)}</span>${num}${ex}${pillHTML(r, { flow: true })}</span>`
      + (v.back ? `<span class="mbp-vg__back">${esc(v.back)}</span>` : '') + '</span>' + brandHTML(o) + glint;
  } else if (side === 'code') {
    // Le verso d'une carte à code (e05) : le QR, le code en clair, la consigne, le numéro de l'exemplaire.
    const s = serialText(v.serial);
    const code = String(v.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const shown = code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
    inner = `<span class="mbp-vg__panel mbp-vg__panel--code"><span class="mbp-vg__head"><span class="mbp-vg__ptitle">${esc(v.series)}</span>`
      + (s ? `<span class="mbp-vg__pmeta">Exemplaire ${esc(s.n)} sur ${esc(s.total)}</span>` : '') + '</span>'
      + `<span class="mbp-vg__qrtile">${v.qr ? `<img src="${esc(v.qr)}" alt="">` : ''}</span>`
      + `<span class="mbp-vg__code">${esc(shown)}</span>`
      + `<span class="mbp-vg__howto">${esc(v.howto || 'Lis le QR avec l’appareil photo du téléphone, ou saisis le code dans l’app : Collection, J’ai un code.')}</span></span>`
      + brandHTML(o);
  } else {
    inner = `<span class="mbp-vg__medal">${picto(RARETES[r].picto)}</span>`
      + `<span class="mbp-vg__panel mbp-vg__panel--dos"><span class="mbp-vg__ptitle">${esc(v.series)}</span>${pillHTML(r, { flow: true })}</span>`
      + brandHTML(o) + glint;
  }
  return `<${tag} ${a.join(' ')}>${inner}</${tag}>`;
}

/**
 * La carte imprimée (D18) : 63 × 88 mm, 3 mm de fond perdu, zone sûre de 5 mm.
 * Rend une planche de 69 × 94 mm (le format à donner à l'imprimeur) ; o.guides trace la coupe et la zone sûre (aperçu seulement).
 */
export function printHTML(v = {}, o = {}) {
  const side = ['verso', 'dos', 'code'].includes(o.side) ? o.side : 'recto';
  const card = vignetteHTML(v, { ...o, print: true, side, hidden: true, empty: false });
  const guides = o.guides ? '<span class="mbp-vg-print__trim"></span><span class="mbp-vg-print__safe"></span>' : '';
  return `<div class="mbp-vg-print" data-rarity="${rarete(v.rarity)}" data-side="${side}" role="img" aria-label="${esc(vignetteLabel(v, { side }))}">`
    + `<span class="mbp-vg-print__bleed"></span>${card}${guides}</div>`;
}

/** Géométrie d'une boîte : largeur d'une vignette sur 2 ou 3 sixièmes du plateau. */
export function boxGeometry(width = 370, mini = false) {
  const border = mini ? 1.5 : 2, pad = mini ? 5 : 8, gap = mini ? 4 : 6;
  const inner = width - 2 * border - 2 * pad;
  const col = (inner - 5 * gap) / 6;
  return { border, pad, gap, inner, col, span: { 2: 2 * col + gap, 3: 3 * col + 2 * gap } };
}

/**
 * Une boîte (une série), en HTML : rangées E1, cases vides en silhouette, doubles « ×3 », couvercle quand elle est complète.
 * b : { title, tint, items: [vignette + { empty, count, isNew }], illustration, art }
 * o : { width, mini, header (true), heading (3), interactive (true), lid: 'closed'|'open'|'none', static, popySrc, logoSrc }
 */
export function boxHTML(b = {}, o = {}) {
  const items = (b.items || []).slice(0, 9);
  const n = Math.max(1, items.length);
  const mini = !!o.mini;
  const W = nb(o.width, 370);
  const g = boxGeometry(W, mini);
  const owned = items.filter((i) => !i.empty).length;
  const complete = owned === n && items.length > 0;
  const lid = o.lid || (complete ? 'closed' : 'none');
  const lidClosed = complete && lid === 'closed';
  const interactive = o.interactive !== false && !lidClosed;
  let k = 0;
  const rows = DISPOSITIONS[n].map(([count, span]) => {
    let cells = '';
    for (let j = 0; j < count; j++) {
      const it = items[k++];
      if (!it) continue;
      const vo = { width: g.span[span], size: span === 3 ? 'm' : 's', empty: !!it.empty, hidden: true, static: o.static, popySrc: o.popySrc, logoSrc: o.logoSrc };
      const label = vignetteLabel(it, { empty: !!it.empty, count: it.count, isNew: it.isNew });
      const badges = (!mini && !it.empty && nb(it.count, 1) > 1 ? `<span class="mbp-vgb__count" aria-hidden="true">×${esc(it.count)}</span>` : '')
        + (!mini && it.isNew && !it.empty ? '<span class="mbp-vgb__new" aria-hidden="true">Nouvelle</span>' : '');
      const style = `style="--u: ${r2(g.span[span] / 63)}px;"`;
      cells += interactive
        ? `<button type="button" class="mbp-vgb__case" ${style} aria-label="${esc(label)}">${vignetteHTML(it, vo)}${badges}</button>`
        : `<span class="mbp-vgb__case" ${style}>${vignetteHTML(it, vo)}${badges}</span>`;
    }
    return `<span class="mbp-vgb__row">${cells}</span>`;
  }).join('');
  const t = teinte(b.tint);
  const H = Math.min(6, Math.max(2, nb(o.heading, 3)));
  const head = o.header === false ? '' : `<div class="mbp-vgb__head"><h${H} class="mbp-vgb__title">${esc(b.title)}</h${H}>`
    + (complete && lid !== 'closed' ? `<span class="mbp-vgb__done">${picto('seal-check/fill')}<span>Complète</span></span>` : '')
    + `<span class="mbp-vgb__total" aria-label="${owned} vignettes sur ${n}">${owned}/${n}</span></div>`;
  let lidHTML = '';
  if (lidClosed) {
    const ill = b.illustration ? ` style="background-image: url(&quot;${esc(b.illustration)}&quot;);"`
      : b.art ? ` style="background: ${esc(ART[b.art] || '')}; background-size: cover;"` : '';
    const lidTag = o.interactive === false ? 'span' : 'button';
    const lidA = lidTag === 'button' ? ` type="button" aria-label="${esc(`${b.title}, boîte complète, ${n} sur ${n}. Ouvrir la boîte`)}"` : ' aria-hidden="true"';
    lidHTML = `<${lidTag} class="mbp-vgb__lid${b.illustration || b.art ? ' has-illustration' : ''}" data-tint="${t}"${lidA}${ill}>`
      + '<span class="mbp-vgb__band"></span>'
      + `<span class="mbp-vgb__lidlabel"><span class="mbp-vgb__lidtitle">${esc(b.title)}</span>`
      + `<span class="mbp-vgb__lidmeta">${picto('seal-check/fill')}<span>Complète · ${n}/${n}</span></span></span></${lidTag}>`;
  }
  const plateStyle = `style="width: ${W}px; --gap: ${g.gap}px;"`;
  const plateA = lidClosed ? ' aria-hidden="true"' : '';
  return `<div class="mbp-vgb${mini ? ' mbp-vgb--mini' : ''}${lidClosed ? ' is-closed' : ''}" data-tint="${t}">${head}`
    + `<div class="mbp-vgb__wrap" style="width: ${W}px;"><div class="mbp-plate${mini ? ' mbp-plate--mini' : ''} mbp-vgb__plate" ${plateStyle}${plateA}>${rows}</div>${lidHTML}</div></div>`;
}
