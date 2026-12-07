import { useState } from "react"
import { Card } from "./types";
import { usePaginatedList } from "@/components/usePaginatedList";


export default function Cards({ visible }: { visible: boolean }) {

    const list = usePaginatedList<Card>({
        command: "Test",
        idPrefix: "card",
    });

    return (
        <div className={`${visible ? "" : "hidden"}`}>HI</div>
    )
}