import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// ── Shared materials ──────────────────────────────────────────────────────────
function makeMaterials() {
  return {
    body:  new THREE.MeshPhongMaterial({ color: 0x1e4080, shininess: 120, specular: 0x4488cc }),
    cabin: new THREE.MeshPhongMaterial({ color: 0x0f2744, shininess: 80,  specular: 0x224466 }),
    glass: new THREE.MeshPhongMaterial({ color: 0x1a3655, shininess: 200, transparent: true, opacity: 0.82, specular: 0x88bbff }),
    tire:  new THREE.MeshPhongMaterial({ color: 0x111827, shininess: 20  }),
    rim:   new THREE.MeshPhongMaterial({ color: 0x94a3b8, shininess: 300, specular: 0xffffff }),
    head:  new THREE.MeshPhongMaterial({ color: 0xe2e8f0, emissive: 0xfef3c7, emissiveIntensity: 0.35 }),
    tail:  new THREE.MeshPhongMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 0.40 }),
    bed:   new THREE.MeshPhongMaterial({ color: 0x172337, shininess: 30  }),
  }
}

// ── Geometry helpers ──────────────────────────────────────────────────────────
// Adds a mesh and returns it; if `hit` is true the mesh is a raycasting target
function addMesh(scene, parts, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, hit = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  if (rx || ry || rz) m.rotation.set(rx, ry, rz)
  m.castShadow = true
  m.receiveShadow = true
  scene.add(m)
  if (hit) parts.push(m)
  return m
}

// Shared wheel set — wheels are clickable targets
function addWheels(scene, parts, mat, positions, wy = 0.38) {
  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 28)
  const rimGeo  = new THREE.CylinderGeometry(0.21, 0.21, 0.28, 18)
  const ROT = Math.PI / 2
  for (const [wx, wz] of positions) {
    addMesh(scene, parts, tireGeo, mat.tire, wx, wy, wz, 0, 0, ROT, true)
    addMesh(scene, parts, rimGeo,  mat.rim,  wx, wy, wz, 0, 0, ROT, false)
  }
}

// ── SEDAN ─────────────────────────────────────────────────────────────────────
function buildSedan(scene, mat) {
  const parts = []
  const add = (geo, m, x, y, z, rx, ry, rz, hit) => addMesh(scene, parts, geo, m, x, y, z, rx, ry, rz, hit)

  // Sill / lower body
  add(new THREE.BoxGeometry(1.80, 0.52, 4.30), mat.body, 0, 0.66, 0, 0,0,0, true)

  // Hood — sloped via rotation (front pitched down ~6°)
  add(new THREE.BoxGeometry(1.76, 0.06, 1.30), mat.body, 0, 0.98, 1.55, -0.10,0,0, true)

  // Trunk lid — sloped (rear pitched down ~8°)
  add(new THREE.BoxGeometry(1.76, 0.06, 1.00), mat.body, 0, 0.96, -1.62, 0.12,0,0, true)

  // Cabin — lower roofline than SUV
  add(new THREE.BoxGeometry(1.60, 0.60, 2.00), mat.cabin, 0, 1.24, -0.12, 0,0,0, true)

  // Windshield (angled ~22°)
  add(new THREE.BoxGeometry(1.52, 0.68, 0.06), mat.glass, 0, 1.26, 0.90, -0.38,0,0, true)

  // Rear glass (angled ~25°)
  add(new THREE.BoxGeometry(1.52, 0.60, 0.06), mat.glass, 0, 1.24, -1.12, 0.42,0,0, true)

  // Side windows L/R
  add(new THREE.BoxGeometry(0.05, 0.52, 1.80), mat.glass,  0.81, 1.24, -0.10, 0,0,0, true)
  add(new THREE.BoxGeometry(0.05, 0.52, 1.80), mat.glass, -0.81, 1.24, -0.10, 0,0,0, true)

  // Bumpers
  add(new THREE.BoxGeometry(1.86, 0.40, 0.16), mat.body, 0,  0.52,  2.23, 0,0,0, true)
  add(new THREE.BoxGeometry(1.86, 0.40, 0.16), mat.body, 0,  0.52, -2.23, 0,0,0, true)

  // Lights (decorative)
  add(new THREE.BoxGeometry(0.40, 0.14, 0.05), mat.head, -0.63, 0.68,  2.32, 0,0,0, false)
  add(new THREE.BoxGeometry(0.40, 0.14, 0.05), mat.head,  0.63, 0.68,  2.32, 0,0,0, false)
  add(new THREE.BoxGeometry(0.40, 0.14, 0.05), mat.tail, -0.63, 0.68, -2.32, 0,0,0, false)
  add(new THREE.BoxGeometry(0.40, 0.14, 0.05), mat.tail,  0.63, 0.68, -2.32, 0,0,0, false)

  addWheels(scene, parts, mat, [[ 1.03,  1.48], [-1.03,  1.48], [ 1.03, -1.48], [-1.03, -1.48]])
  return parts
}

// ── SUV ───────────────────────────────────────────────────────────────────────
function buildSUV(scene, mat) {
  const parts = []
  const add = (geo, m, x, y, z, rx, ry, rz, hit) => addMesh(scene, parts, geo, m, x, y, z, rx, ry, rz, hit)

  // Taller sill
  add(new THREE.BoxGeometry(1.92, 0.60, 4.50), mat.body, 0, 0.75, 0, 0,0,0, true)

  // Hood — flatter than sedan
  add(new THREE.BoxGeometry(1.88, 0.07, 1.30), mat.body, 0, 1.08, 1.62, -0.04,0,0, true)

  // Tailgate — nearly vertical
  add(new THREE.BoxGeometry(1.88, 0.07, 1.00), mat.body, 0, 1.06, -1.72, 0.04,0,0, true)

  // Tall cabin — boxy greenhouse
  add(new THREE.BoxGeometry(1.76, 0.82, 2.40), mat.cabin, 0, 1.52, -0.10, 0,0,0, true)

  // Windshield (shallower angle ~15°)
  add(new THREE.BoxGeometry(1.68, 0.78, 0.06), mat.glass, 0, 1.52, 0.90, -0.26,0,0, true)

  // Rear glass (nearly flat)
  add(new THREE.BoxGeometry(1.68, 0.70, 0.06), mat.glass, 0, 1.50, -1.30, 0.10,0,0, true)

  // Side windows (taller)
  add(new THREE.BoxGeometry(0.06, 0.72, 2.20), mat.glass,  0.88, 1.52, -0.10, 0,0,0, true)
  add(new THREE.BoxGeometry(0.06, 0.72, 2.20), mat.glass, -0.88, 1.52, -0.10, 0,0,0, true)

  // Bumpers (chunkier)
  add(new THREE.BoxGeometry(1.98, 0.48, 0.20), mat.body, 0, 0.58,  2.35, 0,0,0, true)
  add(new THREE.BoxGeometry(1.98, 0.48, 0.20), mat.body, 0, 0.58, -2.35, 0,0,0, true)

  // Lights
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.head, -0.68, 0.80,  2.46, 0,0,0, false)
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.head,  0.68, 0.80,  2.46, 0,0,0, false)
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.tail, -0.68, 0.80, -2.46, 0,0,0, false)
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.tail,  0.68, 0.80, -2.46, 0,0,0, false)

  addWheels(scene, parts, mat, [[ 1.10,  1.55], [-1.10,  1.55], [ 1.10, -1.55], [-1.10, -1.55]], 0.42)
  return parts
}

// ── TRUCK ─────────────────────────────────────────────────────────────────────
function buildTruck(scene, mat) {
  const parts = []
  const add = (geo, m, x, y, z, rx, ry, rz, hit) => addMesh(scene, parts, geo, m, x, y, z, rx, ry, rz, hit)

  // ── Cab (front half) ───────────────────────────────────────────────────────
  // Cab sill
  add(new THREE.BoxGeometry(1.90, 0.60, 2.30), mat.body, 0, 0.76, 1.10, 0,0,0, true)

  // Cab hood
  add(new THREE.BoxGeometry(1.86, 0.07, 1.00), mat.body, 0, 1.10, 1.92, -0.06,0,0, true)

  // Cab roof / cabin
  add(new THREE.BoxGeometry(1.78, 0.84, 1.60), mat.cabin, 0, 1.54, 0.92, 0,0,0, true)

  // Windshield
  add(new THREE.BoxGeometry(1.70, 0.78, 0.06), mat.glass, 0, 1.54, 1.74, -0.28,0,0, true)

  // Rear cab glass (flat)
  add(new THREE.BoxGeometry(1.62, 0.72, 0.06), mat.glass, 0, 1.52, 0.12, 0.06,0,0, true)

  // Side windows
  add(new THREE.BoxGeometry(0.06, 0.72, 1.44), mat.glass,  0.89, 1.54, 0.92, 0,0,0, true)
  add(new THREE.BoxGeometry(0.06, 0.72, 1.44), mat.glass, -0.89, 1.54, 0.92, 0,0,0, true)

  // Front bumper
  add(new THREE.BoxGeometry(1.96, 0.50, 0.20), mat.body, 0, 0.58, 2.46, 0,0,0, true)

  // Front lights
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.head, -0.68, 0.80, 2.57, 0,0,0, false)
  add(new THREE.BoxGeometry(0.44, 0.16, 0.06), mat.head,  0.68, 0.80, 2.57, 0,0,0, false)

  // ── Bed (rear half) ────────────────────────────────────────────────────────
  // Bed floor
  add(new THREE.BoxGeometry(1.90, 0.10, 2.40), mat.bed, 0, 0.78, -1.20, 0,0,0, true)

  // Bed side walls
  add(new THREE.BoxGeometry(0.10, 0.44, 2.40), mat.body,  0.90, 1.02, -1.20, 0,0,0, true)
  add(new THREE.BoxGeometry(0.10, 0.44, 2.40), mat.body, -0.90, 1.02, -1.20, 0,0,0, true)

  // Tailgate
  add(new THREE.BoxGeometry(1.90, 0.44, 0.10), mat.body, 0, 1.02, -2.42, 0,0,0, true)

  // Rear lights
  add(new THREE.BoxGeometry(0.32, 0.16, 0.06), mat.tail, -0.70, 1.02, -2.48, 0,0,0, false)
  add(new THREE.BoxGeometry(0.32, 0.16, 0.06), mat.tail,  0.70, 1.02, -2.48, 0,0,0, false)

  addWheels(scene, parts, mat, [[ 1.10,  1.55], [-1.10,  1.55], [ 1.10, -1.40], [-1.10, -1.40]], 0.42)
  return parts
}

// ── VAN ───────────────────────────────────────────────────────────────────────
function buildVan(scene, mat) {
  const parts = []
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, hit = true) =>
    addMesh(scene, parts, geo, m, x, y, z, rx, ry, rz, hit)

  // Tall boxy body — single slab
  add(new THREE.BoxGeometry(1.96, 1.70, 4.80), mat.body, 0, 1.10, -0.10)

  // Flat slab front face — van nose
  add(new THREE.BoxGeometry(1.96, 1.70, 0.18), mat.cabin, 0, 1.10, 2.49)

  // Windshield (nearly vertical ~8° tilt)
  add(new THREE.BoxGeometry(1.76, 0.92, 0.06), mat.glass, 0, 1.36, 2.20, -0.14)

  // Rear doors glass panel
  add(new THREE.BoxGeometry(1.76, 0.92, 0.06), mat.glass, 0, 1.36, -2.50, 0.06)

  // Side windows (small, high up)
  add(new THREE.BoxGeometry(0.06, 0.60, 3.60), mat.glass,  0.99, 1.48, -0.10)
  add(new THREE.BoxGeometry(0.06, 0.60, 3.60), mat.glass, -0.99, 1.48, -0.10)

  // Front bumper (lower)
  add(new THREE.BoxGeometry(2.02, 0.38, 0.18), mat.body, 0, 0.36, 2.50)

  // Front lights (high on face)
  add(new THREE.BoxGeometry(0.46, 0.18, 0.06), mat.head, -0.70, 0.78, 2.60, 0,0,0, false)
  add(new THREE.BoxGeometry(0.46, 0.18, 0.06), mat.head,  0.70, 0.78, 2.60, 0,0,0, false)

  // Rear lights
  add(new THREE.BoxGeometry(0.46, 0.22, 0.06), mat.tail, -0.70, 0.78, -2.60, 0,0,0, false)
  add(new THREE.BoxGeometry(0.46, 0.22, 0.06), mat.tail,  0.70, 0.78, -2.60, 0,0,0, false)

  addWheels(scene, parts, mat, [[ 1.10,  1.70], [-1.10,  1.70], [ 1.10, -1.70], [-1.10, -1.70]], 0.42)
  return parts
}

// ── Builder map ───────────────────────────────────────────────────────────────
const BUILDERS = { sedan: buildSedan, suv: buildSUV, truck: buildTruck, van: buildVan }

// ── Marker helpers ────────────────────────────────────────────────────────────
function makeMarker(position) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  )
  mesh.position.copy(position)
  mesh.userData.isMarker = true
  return mesh
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function CarScene3D({ vehicleType = 'sedan', initialMarkers = [], onMarkersChange, readOnly = false }) {
  const containerRef = useRef(null)

  const R = useRef({
    scene: null, camera: null, renderer: null,
    carParts: [], markerMeshes: [],
    markers: initialMarkers.map(m => ({ ...m })),
    azimuth: 0.55, elevation: 0.42,
    isDragging: false, dragDist: 0, lastX: 0, lastY: 0,
    readOnly, onMarkersChange,
    vehicleType,
    mat: null,
  })

  // Keep mutable props fresh on every render
  useEffect(() => {
    R.current.readOnly        = readOnly
    R.current.onMarkersChange = onMarkersChange
  })

  // Swap vehicle model when vehicleType changes (after initial mount)
  useEffect(() => {
    const r = R.current
    if (!r.scene || r.vehicleType === vehicleType) return
    r.vehicleType = vehicleType

    // Remove old car parts
    for (const m of r.carParts) r.scene.remove(m)
    r.carParts = []

    // Build new model
    const builder = BUILDERS[vehicleType] ?? buildSedan
    r.carParts = builder(r.scene, r.mat)

    redrawRef.current?.()
  }, [vehicleType]) // eslint-disable-line react-hooks/exhaustive-deps

  const redrawRef = useRef(null)

  // Main Three.js setup — runs once on mount
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const r = R.current
    r.vehicleType = vehicleType

    // ── Scene ────────────────────────────────────────────────────────────────
    r.scene = new THREE.Scene()
    r.scene.background = new THREE.Color(0x0d1117)
    r.scene.fog = new THREE.Fog(0x0d1117, 20, 32)

    const W = container.clientWidth  || 400
    const H = container.clientHeight || 280
    r.camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100)

    r.renderer = new THREE.WebGLRenderer({ antialias: true })
    r.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    r.renderer.setSize(W, H)
    r.renderer.shadowMap.enabled = true
    r.renderer.shadowMap.type    = THREE.PCFSoftShadowMap
    container.appendChild(r.renderer.domElement)

    // ── Lighting ─────────────────────────────────────────────────────────────
    r.scene.add(new THREE.AmbientLight(0xffffff, 0.50))

    const key = new THREE.DirectionalLight(0xffffff, 1.10)
    key.position.set(5, 10, 7)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.near   = 1
    key.shadow.camera.far    = 22
    key.shadow.camera.left   = -8
    key.shadow.camera.right  = 8
    key.shadow.camera.top    = 8
    key.shadow.camera.bottom = -8
    r.scene.add(key)

    const fill = new THREE.DirectionalLight(0x6ea8fe, 0.55)
    fill.position.set(-6, 3, -5)
    r.scene.add(fill)

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.30)
    rim.position.set(0, -1, -9)
    r.scene.add(rim)

    const top = new THREE.DirectionalLight(0xdde8ff, 0.20)
    top.position.set(0, 12, 0)
    r.scene.add(top)

    // ── Ground ───────────────────────────────────────────────────────────────
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshPhongMaterial({ color: 0x080c13 }),
    )
    ground.rotation.x   = -Math.PI / 2
    ground.receiveShadow = true
    r.scene.add(ground)

    // ── Car ──────────────────────────────────────────────────────────────────
    r.mat      = makeMaterials()
    const builder = BUILDERS[vehicleType] ?? buildSedan
    r.carParts = builder(r.scene, r.mat)

    // ── Initial markers ───────────────────────────────────────────────────────
    for (const m of r.markers) {
      const mesh = makeMarker(new THREE.Vector3(m.x, m.y, m.z))
      r.scene.add(mesh)
      r.markerMeshes.push(mesh)
    }

    // ── Camera orbit ─────────────────────────────────────────────────────────
    const TARGET = new THREE.Vector3(0, 0.80, 0)
    const RADIUS = 9.0

    function placeCamera() {
      const az = r.azimuth, el = r.elevation
      r.camera.position.set(
        TARGET.x + RADIUS * Math.cos(el) * Math.sin(az),
        TARGET.y + RADIUS * Math.sin(el),
        TARGET.z + RADIUS * Math.cos(el) * Math.cos(az),
      )
      r.camera.lookAt(TARGET)
    }

    function redraw() {
      placeCamera()
      r.renderer.render(r.scene, r.camera)
    }

    redrawRef.current = redraw
    redraw()

    // ── Pointer interaction ───────────────────────────────────────────────────
    const canvas = r.renderer.domElement

    function startDrag(cx, cy) {
      r.isDragging = true
      r.lastX = cx; r.lastY = cy; r.dragDist = 0
    }

    function moveDrag(cx, cy) {
      if (!r.isDragging) return
      const dx = cx - r.lastX
      const dy = cy - r.lastY
      r.dragDist  += Math.abs(dx) + Math.abs(dy)
      r.azimuth   -= dx * 0.007
      r.elevation  = Math.max(0.06, Math.min(1.40, r.elevation + dy * 0.007))
      r.lastX = cx; r.lastY = cy
      redraw()
    }

    function endDrag(cx, cy) {
      r.isDragging = false
      if (r.dragDist < 8 && !r.readOnly) handleTap(cx, cy)
    }

    function handleTap(cx, cy) {
      const rect = canvas.getBoundingClientRect()
      const ndc  = {
        x:  ((cx - rect.left) / rect.width)  * 2 - 1,
        y: -((cy - rect.top)  / rect.height) * 2 + 1,
      }
      const ray = new THREE.Raycaster()
      ray.setFromCamera(ndc, r.camera)

      const mhit = ray.intersectObjects(r.markerMeshes)
      if (mhit.length > 0) {
        const mesh = mhit[0].object
        r.scene.remove(mesh)
        r.markerMeshes = r.markerMeshes.filter(m => m !== mesh)
        r.markers = r.markerMeshes.map(m => ({
          x: +m.position.x.toFixed(3),
          y: +m.position.y.toFixed(3),
          z: +m.position.z.toFixed(3),
        }))
        redraw()
        r.onMarkersChange?.(r.markers)
        return
      }

      const chit = ray.intersectObjects(r.carParts)
      if (chit.length > 0) {
        const pt   = chit[0].point
        const mObj = { x: +pt.x.toFixed(3), y: +pt.y.toFixed(3), z: +pt.z.toFixed(3) }
        r.markers  = [...r.markers, mObj]
        const mesh = makeMarker(pt)
        r.scene.add(mesh)
        r.markerMeshes.push(mesh)
        redraw()
        r.onMarkersChange?.(r.markers)
      }
    }

    canvas.addEventListener('mousedown',   e => startDrag(e.clientX, e.clientY))
    canvas.addEventListener('mousemove',   e => moveDrag(e.clientX, e.clientY))
    canvas.addEventListener('mouseup',     e => endDrag(e.clientX, e.clientY))
    canvas.addEventListener('mouseleave',  () => { r.isDragging = false })
    canvas.addEventListener('contextmenu', e => e.preventDefault())

    canvas.addEventListener('touchstart', e => {
      const t = e.touches[0]; startDrag(t.clientX, t.clientY)
    }, { passive: true })
    canvas.addEventListener('touchmove', e => {
      const t = e.touches[0]; moveDrag(t.clientX, t.clientY)
    }, { passive: true })
    canvas.addEventListener('touchend', e => {
      const t = e.changedTouches[0]; endDrag(t.clientX, t.clientY)
    })

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth, h = container.clientHeight
      if (!w || !h) return
      r.camera.aspect = w / h
      r.camera.updateProjectionMatrix()
      r.renderer.setSize(w, h)
      redraw()
    })
    ro.observe(container)

    return () => {
      ro.disconnect()
      r.renderer.dispose()
      redrawRef.current = null
      if (container.contains(r.renderer.domElement)) {
        container.removeChild(r.renderer.domElement)
      }
      r.scene = null; r.camera = null; r.renderer = null
    }
  }, []) // intentionally runs once

  return (
    <div ref={containerRef} className="w-full rounded-xl overflow-hidden" style={{ height: 280 }} />
  )
}
