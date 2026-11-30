export default function Decks({ visible }: { visible: boolean }) {
    return (
        <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
            DECKS
        </div>
    )
}