import React, { useLayoutEffect, useRef, useState } from "react";
import { Menu, MenuButton, MenuItem, MenuList, Portal } from "@chakra-ui/react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";

export default function NavigationShortcuts({ items, current, parent }) {
  const container = useRef(null);
  const measurements = useRef(null);
  const [visibleCount, setVisibleCount] = useState(0);

  useLayoutEffect(() => {
    const row = container.current;
    const labels = measurements.current;
    function fitItems() {
      const widths = Array.from(labels.children, node => node.getBoundingClientRect().width);
      const moreWidth = widths.pop();
      const available = row.getBoundingClientRect().width;
      if (widths.reduce((sum, width) => sum + width, 0) <= available) {
        setVisibleCount(widths.length);
        return;
      }
      let used = 0;
      let count = 0;
      for (const width of widths) {
        used += width;
        if (used + moreWidth > available) break;
        count++;
      }
      setVisibleCount(count);
    }
    fitItems();
    const observer = new ResizeObserver(fitItems);
    observer.observe(row);
    observer.observe(labels);
    return () => observer.disconnect();
  }, [items]);

  const remaining = items.slice(visibleCount);
  const linkProps = item => ({
    to: item.path,
    state: { navigationParent: parent },
    "aria-current": current === item.path ? "page" : undefined,
  });
  return <div className="ws-shortcuts" ref={container}>
    <div className="ws-measure-clip" aria-hidden="true">
      <div className="ws-measure" ref={measurements}>
        {items.map(item => <span key={item.path} className="ws-tile">{item.label}</span>)}
        <span className="ws-tile ws-more">More <ChevronDown size={14}/></span>
      </div>
    </div>
    {items.slice(0, visibleCount).map(item =>
      <Link key={item.path} className="ws-tile" {...linkProps(item)}>{item.label}</Link>
    )}
    {remaining.length > 0 && <Menu placement="bottom-end" isLazy>
      <MenuButton className="ws-tile ws-more" data-active-page={remaining.some(item => item.path === current) || undefined}>
        More <ChevronDown size={14}/>
      </MenuButton>
      <Portal><MenuList className="ws-overflow-menu">{remaining.map(item =>
        <MenuItem key={item.path} as={Link} {...linkProps(item)}>{item.label}</MenuItem>
      )}</MenuList></Portal>
    </Menu>}
  </div>;
}
