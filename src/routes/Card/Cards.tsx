import { useState } from "react"
import { Card } from "./types";


export default function Cards({ visible }: { visible: boolean }) {
    const [cards, setCards] = useState<Card[]>([]);

    return (
        <div className={`${visible ? "" : "hidden"}`}>HI</div>
    )
}