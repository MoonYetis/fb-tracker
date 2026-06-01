import { useEffect, useRef, useState } from 'react';

interface Particle {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number;
  amount: number;
  color: string;
}

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  balance: number;
  pulse: number;
}

interface Connection {
  from: string;
  to: string;
  intensity: number;
}

interface FlowGraphProps {
  newTx: any | null;
}

export default function FlowGraph({ newTx }: FlowGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 260 });
  
  const nodesRef = useRef<Node[]>([]);
  const connectionsRef = useRef<Connection[]>([]);
  const particlesRef = useRef<Particle[]>([]);

  // Monitor container size autonomously
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({
          width: Math.max(100, width),
          height: Math.max(100, height),
        });
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Initialize network layout (nodes & wires)
  useEffect(() => {
    const { width, height } = dimensions;
    
    // Create central nodes
    const initialNodes: Node[] = [
      { id: 'center', label: 'Mempool Core', x: width / 2, y: height / 2, balance: 100000, pulse: 0 },
      { id: 'walletA', label: 'Exchange 1', x: width * 0.2, y: height * 0.3, balance: 450000, pulse: 0 },
      { id: 'walletB', label: 'Yeti Whale #1', x: width * 0.8, y: height * 0.4, balance: 1240500, pulse: 0 },
      { id: 'walletC', label: 'Miner Pool', x: width * 0.35, y: height * 0.8, balance: 892100, pulse: 0 },
      { id: 'walletD', label: 'Cold Vault', x: width * 0.7, y: height * 0.75, balance: 320119, pulse: 0 },
      { id: 'walletE', label: 'Yeti Whale #2', x: width * 0.15, y: height * 0.7, balance: 185200, pulse: 0 },
    ];

    const initialConnections: Connection[] = [
      { from: 'walletA', to: 'center', intensity: 0.8 },
      { from: 'center', to: 'walletB', intensity: 1.0 },
      { from: 'walletC', to: 'walletA', intensity: 0.5 },
      { from: 'center', to: 'walletD', intensity: 0.7 },
      { from: 'walletE', to: 'center', intensity: 0.4 },
      { from: 'walletB', to: 'walletD', intensity: 0.3 },
    ];

    nodesRef.current = initialNodes;
    connectionsRef.current = initialConnections;
  }, [dimensions]);

  // Push new visual particles when live transactions are received
  useEffect(() => {
    if (!newTx) return;

    const { width, height } = dimensions;
    const fromNodes = nodesRef.current;
    
    // Select dynamic source and destination from existing node list, or spawn transient nodes
    const sourceNode = fromNodes[Math.floor(Math.random() * fromNodes.length)] || fromNodes[0];
    const targetNode = fromNodes.find(n => n.id !== sourceNode.id) || fromNodes[1];

    if (sourceNode && targetNode) {
      // Trigger source node flash pulse
      sourceNode.pulse = 1.0;

      // Spawn flowing asset particle
      particlesRef.current.push({
        id: Math.random().toString(),
        x: sourceNode.x,
        y: sourceNode.y,
        targetX: targetNode.x,
        targetY: targetNode.y,
        progress: 0,
        speed: 0.015 + Math.random() * 0.01,
        amount: newTx.amount,
        color: newTx.amount > 100 ? '#22d3ee' : '#0891b2', // bright cyan for big transfers, darker for micro
      });
    }
  }, [newTx, dimensions]);

  // Redraw physics rendering frames loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = () => {
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);

      // 1. Draw static grid backdrop lines (sleek coordinate grids)
      ctx.strokeStyle = 'rgba(39, 39, 42, 0.3)';
      ctx.lineWidth = 1;
      
      const gridSize = 40;
      for (let x = 0; x < dimensions.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, dimensions.height);
        ctx.stroke();
      }
      for (let y = 0; y < dimensions.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(dimensions.width, y);
        ctx.stroke();
      }

      // 2. Draw ambient networking circles (radar rings)
      const centerX = dimensions.width / 2;
      const centerY = dimensions.height / 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 120, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.04)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.02)';
      ctx.stroke();

      // 3. Draw connection wires
      connectionsRef.current.forEach((conn) => {
        const fromNode = nodesRef.current.find(n => n.id === conn.from);
        const toNode = nodesRef.current.find(n => n.id === conn.to);
        if (!fromNode || !toNode) return;

        ctx.beginPath();
        ctx.moveTo(fromNode.x, fromNode.y);
        ctx.lineTo(toNode.x, toNode.y);
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.05 + conn.intensity * 0.08})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // 4. Update and render particles flowing
      particlesRef.current = particlesRef.current.filter((p) => {
        p.progress += p.speed;
        
        // Calculate current position
        p.x = p.x + (p.targetX - p.x) * p.speed * 2.5;
        p.y = p.y + (p.targetY - p.y) * p.speed * 2.5;

        // Draw particle trail glow
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + Math.min(p.amount / 100, 6), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        
        // Glow effect
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.shadowBlur = 0; // disable shadow for other items

        // Display transaction volume tag floating next to it
        if (p.amount > 5) {
          ctx.fillStyle = 'rgba(161, 161, 170, 0.8)';
          ctx.font = '7px Courier New';
          ctx.fillText(`${p.amount.toFixed(1)} FB`, p.x + 8, p.y - 2);
        }

        return p.progress < 1 && Math.abs(p.x - p.targetX) > 2;
      });

      // 5. Update and render address node hubs
      nodesRef.current.forEach((node) => {
        // Soft elastic decay
        if (node.pulse > 0.02) {
          node.pulse -= 0.02;
        } else {
          node.pulse = 0;
        }

        // Base circle
        ctx.beginPath();
        const originalRadius = node.id === 'center' ? 8 : 5;
        const currentRadius = originalRadius + node.pulse * 6;
        ctx.arc(node.x, node.y, currentRadius, 0, Math.PI * 2);
        
        // Node Hub coloring
        if (node.id === 'center') {
          ctx.fillStyle = `rgba(34, 211, 238, ${0.4 + node.pulse * 0.6})`;
          ctx.strokeStyle = '#22d3ee';
        } else {
          ctx.fillStyle = '#18181b';
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.5 + node.pulse * 0.5})`;
        }
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();

        // Node Label
        ctx.fillStyle = node.id === 'center' || node.pulse > 0 ? '#f4f4f5' : '#a1a1aa';
        ctx.font = '8px Helvetica, Arial';
        ctx.textAlign = 'center';
        ctx.fillText(node.label, node.x, node.y - currentRadius - 5);
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [dimensions]);

  return (
    <div id="flow-graph-container" ref={containerRef} className="flow-viz w-full flex-1">
      <canvas
        id="flow-graph-canvas"
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="block"
      />
    </div>
  );
}
