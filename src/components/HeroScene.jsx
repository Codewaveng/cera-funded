// Real-time 3D hero: a rising helix of glossy candlesticks, floating coins and a glass ring.
// No network assets: lighting comes from in-scene Lightformers, coin faces are drawn to canvas.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer } from '@react-three/drei'
import * as THREE from 'three'

const GREEN = '#0FB863'
const LIME = '#C8F542'

function rng(seed) {
  let s = seed
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280)
}

function useCoinTexture(src, fallbackGlyph) {
  const [tex, setTex] = useState(null)
  useEffect(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')
    const paint = (img) => {
      const grd = g.createRadialGradient(200, 180, 40, 256, 256, 260)
      grd.addColorStop(0, '#1b3b2c'); grd.addColorStop(1, '#06140d')
      g.fillStyle = grd; g.beginPath(); g.arc(256, 256, 256, 0, Math.PI * 2); g.fill()
      g.lineWidth = 18; g.strokeStyle = 'rgba(200,245,66,.55)'; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke()
      if (img) g.drawImage(img, 106, 106, 300, 300)
      else {
        g.fillStyle = LIME; g.font = '900 300px Satoshi, Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText(fallbackGlyph, 256, 270)
      }
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      setTex(t)
    }
    if (!src) return paint(null)
    const img = new Image()
    img.onload = () => paint(img)
    img.onerror = () => paint(null)
    img.src = src
  }, [src, fallbackGlyph])
  return tex
}

function Coin({ src, glyph, position, scale = 1, speed = 1 }) {
  const ref = useRef()
  const tex = useCoinTexture(src, glyph)
  useFrame((_, d) => { if (ref.current) ref.current.rotation.y += d * 0.6 * speed })
  if (!tex) return null
  return (
    <Float speed={1.4 * speed} rotationIntensity={0.6} floatIntensity={1.2}>
      <group ref={ref} position={position} scale={scale} rotation={[Math.PI / 2, 0, 0.3]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.55, 0.55, 0.12, 64]} />
          <meshPhysicalMaterial attach="material-0" color="#9fe7c2" metalness={1} roughness={0.22} clearcoat={1} />
          <meshPhysicalMaterial attach="material-1" map={tex} metalness={0.35} roughness={0.35} clearcoat={1} />
          <meshPhysicalMaterial attach="material-2" map={tex} metalness={0.35} roughness={0.35} clearcoat={1} />
        </mesh>
      </group>
    </Float>
  )
}

function CandleHelix({ count = 34 }) {
  const group = useRef()
  const candles = useMemo(() => {
    const r = rng(7)
    let price = 0
    return Array.from({ length: count }, (_, i) => {
      const up = r() > 0.3
      price += up ? 0.06 : -0.03
      const h = 0.35 + r() * 0.75
      const a = i * 0.42
      return { up, h, wick: h + 0.25 + r() * 0.35, x: Math.cos(a) * 2.25, z: Math.sin(a) * 2.25, y: -2.4 + i * 0.145 + price * 0.4 }
    })
  }, [count])
  const upMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: GREEN, metalness: 0.55, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color('#073b22'), emissiveIntensity: 0.35 }), [])
  const downMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#14241c', metalness: 0.9, roughness: 0.22, clearcoat: 1 }), [])
  const wickMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfe9dc', metalness: 0.8, roughness: 0.3 }), [])
  useFrame((state, d) => {
    if (!group.current) return
    group.current.rotation.y += d * 0.12
    const { x, y } = state.pointer
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -y * 0.18 + 0.12, 0.04)
    group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, x * 0.08, 0.04)
  })
  return (
    <group ref={group} scale={0.8} position={[0.4, -0.3, 0]}>
      {candles.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]}>
          <mesh material={c.up ? upMat : downMat} castShadow>
            <boxGeometry args={[0.26, c.h, 0.26]} />
          </mesh>
          <mesh material={wickMat}>
            <cylinderGeometry args={[0.018, 0.018, c.wick, 8]} />
          </mesh>
        </group>
      ))}
      <mesh rotation={[Math.PI / 2.15, 0, 0]} position={[0, 0.1, 0]}>
        <torusGeometry args={[3.05, 0.045, 24, 200]} />
        <meshPhysicalMaterial color="#d9fbe9" metalness={0} roughness={0.05} transmission={1} thickness={0.6} ior={1.4} clearcoat={1} />
      </mesh>
      <mesh rotation={[Math.PI / 1.8, 0.3, 0]} position={[0, -0.4, 0]}>
        <torusGeometry args={[3.6, 0.02, 16, 200]} />
        <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.6} />
      </mesh>
    </group>
  )
}

export default function HeroScene({ compact = false }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0.3, compact ? 15 : 13.5], fov: 34 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} color="#ffffff" />
      <pointLight position={[-4, -2, 3]} intensity={18} color={GREEN} />
      <pointLight position={[3, 3, -2]} intensity={10} color={LIME} />
      <CandleHelix />
      <Coin src="/brand/coins/btc.svg" position={[-2.7, 1.4, 1.2]} scale={1.05} />
      <Coin src="/brand/coins/eth.svg" position={[2.8, 1.9, 0.6]} scale={0.85} speed={1.2} />
      <Coin src="/brand/partners/metatrader5-sign.svg" position={[2.4, -1.6, 1.4]} scale={0.95} speed={0.9} />
      <Coin glyph="₦" position={[-2.2, -1.8, 1.6]} scale={1.15} speed={0.8} />
      {!compact && <Coin src="/brand/coins/sol.svg" position={[0.3, 2.9, -0.8]} scale={0.7} speed={1.3} />}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 4]} scale={[8, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.5} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color={GREEN} />
        <Lightformer form="ring" intensity={2} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={3} color={LIME} />
        <Lightformer form="rect" intensity={1} position={[0, -4, 2]} scale={[8, 1, 1]} color="#0b3d27" />
      </Environment>
    </Canvas>
  )
}
