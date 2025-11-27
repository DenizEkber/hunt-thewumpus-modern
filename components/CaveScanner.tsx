import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { GameState, HazardType } from '../types';

interface CaveScannerProps {
  gameState: GameState;
  onNodeClick: (id: number) => void;
  height?: number;
}

const CaveScanner: React.FC<CaveScannerProps> = ({ gameState, onNodeClick, height = 300 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  // Robust dimension detection
  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const { width, height: measuredHeight } = containerRef.current.getBoundingClientRect();
        // Fallback to prop height if container has no height yet (e.g. initial flex layout)
        const finalHeight = measuredHeight || height;
        
        if (width > 0) {
            setDimensions(prev => {
                // Only update if changed to avoid loop
                if (prev.width === width && prev.height === finalHeight) return prev;
                return { width, height: finalHeight };
            });
        }
      }
    };

    // Measure immediately
    measure();
    
    // Also use timer to catch layout shifts shortly after mount
    const timer = setTimeout(measure, 100);

    const observer = new ResizeObserver(() => {
        measure();
    });

    if (containerRef.current) {
        observer.observe(containerRef.current);
    }

    window.addEventListener('resize', measure);

    return () => {
        observer.disconnect();
        window.removeEventListener('resize', measure);
        clearTimeout(timer);
    };
  }, [height]);

  useEffect(() => {
    if (!svgRef.current || dimensions.width === 0) return;

    const { width } = dimensions;
    const renderHeight = dimensions.height;
    const { rooms, player, scannedRooms } = gameState;

    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr("viewBox", [0, 0, width, renderHeight])
      .style("background", "radial-gradient(circle at center, #0a0f14 0%, #000 100%)");

    // Filter nodes for Fog of War
    const visibleRoomIds = new Set<number>();
    
    rooms.forEach(r => {
        if (r.visited || scannedRooms.includes(r.id)) visibleRoomIds.add(r.id);
        if (r.visited) {
            r.connections.forEach(c => visibleRoomIds.add(c));
        }
    });

    const nodes = rooms.filter(r => visibleRoomIds.has(r.id)).map(r => ({ ...r }));
    
    // Calculate links
    const links: { source: number; target: number }[] = [];
    rooms.forEach(room => {
      room.connections.forEach(target => {
        // Prevent duplicate links and ensure both nodes are visible
        if (room.id < target && visibleRoomIds.has(room.id) && visibleRoomIds.has(target)) {
          links.push({ source: room.id, target });
        }
      });
    });

    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(50))
      .force("charge", d3.forceManyBody().strength(-200)) // Increased repulsion
      .force("center", d3.forceCenter(width / 2, renderHeight / 2))
      .force("collide", d3.forceCollide().radius(35));

    // Hexagon Path Helper
    const hexPath = (r: number) => {
       const points = [];
       for(let i=0; i<6; i++) {
           const angle = (Math.PI / 3) * i;
           points.push([r * Math.cos(angle), r * Math.sin(angle)]);
       }
       return "M" + points.map(p => p.join(",")).join("L") + "Z";
    };

    // --- RENDER ELEMENTS ---
    
    // Links
    const link = svg.append("g")
      .attr("stroke-opacity", 0.6)
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", (d: any) => {
         const s = rooms[d.source.id];
         const t = rooms[d.target.id];
         return (s.visited && t.visited) ? 2 : 1;
      })
      .attr("stroke", (d: any) => {
         const s = rooms[d.source.id];
         const t = rooms[d.target.id];
         if (s.visited && t.visited) return "#00f3ff"; 
         return "#333";
      });

    // Add pulse animation to active visible links
    link.filter((d: any) => {
        const s = rooms[d.source.id];
        const t = rooms[d.target.id];
        return !!(s.visited && t.visited);
    })
    .append("animate")
    .attr("attributeName", "stroke-opacity")
    .attr("values", "0.2;1;0.2")
    .attr("dur", "2s")
    .attr("repeatCount", "indefinite");

    // Nodes Group
    const node = svg.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .attr("cursor", (d) => {
         const isNeighbor = rooms[player.currentRoom].connections.includes(d.id);
         return isNeighbor ? "pointer" : "default";
      })
      .on("click", (event, d) => {
        if (gameState.rooms[gameState.player.currentRoom].connections.includes(d.id)) {
            onNodeClick(d.id);
        }
      });

    // Node Shape (Hexagon)
    node.append("path")
      .attr("d", d => hexPath(d.id === player.currentRoom ? 18 : 12))
      .attr("fill", (d) => {
        if (d.id === player.currentRoom) return "#00f3ff";
        if (d.visited) return "#050505";
        return "#111";
      })
      .attr("stroke", (d) => {
         if (d.id === player.currentRoom) return "#fff";
         if (scannedRooms.includes(d.id) && d.hazard !== HazardType.NONE) return "#ff003c";
         if (d.visited) return "#00f3ff";
         return "#333";
      })
      .attr("stroke-width", d => d.id === player.currentRoom ? 2 : 1)
      .attr("class", d => d.id === player.currentRoom ? "drop-shadow-[0_0_10px_#00f3ff]" : "");

    // Pulse effect for active player node
    const playerNode = node.filter(d => d.id === player.currentRoom);
    if (!playerNode.empty()) {
        playerNode.append("path")
            .attr("d", hexPath(22))
            .attr("fill", "none")
            .attr("stroke", "#00f3ff")
            .attr("stroke-width", 1)
            .attr("opacity", 0.5)
            .append("animate")
            .attr("attributeName", "opacity")
            .attr("values", "0.5;0;0.5")
            .attr("dur", "1.5s")
            .attr("repeatCount", "indefinite");
    }

    // Pulse effect for neighbor nodes (Valid moves)
    const neighborNodes = node.filter(d => rooms[player.currentRoom].connections.includes(d.id));
    if (!neighborNodes.empty()) {
        neighborNodes.append("path")
            .attr("d", hexPath(18))
            .attr("fill", "none")
            .attr("stroke", "#00f3ff")
            .attr("stroke-width", 1)
            .attr("stroke-dasharray", "3,2")
            .attr("opacity", 0.3)
            .append("animate")
            .attr("attributeName", "opacity")
            .attr("values", "0.1;0.8;0.1")
            .attr("dur", "2s")
            .attr("repeatCount", "indefinite");
    }

    // Hazard Icons
    node.filter(d => scannedRooms.includes(d.id) && d.hazard !== HazardType.NONE)
        .append("text")
        .text("!")
        .attr("dy", 5)
        .attr("text-anchor", "middle")
        .attr("fill", "#ff003c")
        .attr("font-weight", "bold");

    // Labels
    node.append("text")
      .attr("dy", d => d.id === player.currentRoom ? 32 : 24)
      .text(d => d.id)
      .attr("text-anchor", "middle")
      .attr("fill", "#00f3ff")
      .attr("font-size", "10px")
      .attr("font-family", "monospace");


    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };

  }, [gameState, dimensions, onNodeClick]);

  return (
    <div ref={containerRef} className="relative border border-slate-800 bg-black rounded-lg overflow-hidden shadow-inner h-full flex flex-col min-h-[200px]">
        <div className="absolute top-2 left-2 text-[10px] font-mono text-neon-blue animate-pulse z-10 bg-black/50 px-2 py-1 rounded border border-neon-blue/30 pointer-events-none">
             LIDAR SCANNER :: ACTIVE
        </div>
        <svg ref={svgRef} className="w-full h-full block flex-1" style={{display: dimensions.width ? 'block' : 'none'}} />
        {dimensions.width === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-neon-blue font-mono text-xs animate-pulse">
                INITIALIZING SENSORS...
            </div>
        )}
    </div>
  );
};

export default CaveScanner;