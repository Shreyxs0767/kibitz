import Image from "next/image";
import { botAvatar, type Bot } from "@/lib/engine/bots";

/** A bot's face on its colour tile. `round` makes it a circle, for stacked rows. */
export function BotAvatar({
  bot,
  size = 48,
  round = false,
  className = "",
}: {
  bot: Pick<Bot, "id" | "name" | "colors">;
  size?: number;
  round?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`relative block shrink-0 overflow-hidden shadow-[0_10px_24px_-10px_rgb(0_0_0/0.8),inset_0_1px_0_rgb(255_255_255/0.35)] ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: round ? size : size * 0.32,
        background: `radial-gradient(120% 90% at 30% 15%, ${bot.colors[0]}, ${bot.colors[1]})`,
      }}
      title={bot.name}
    >
      <Image
        src={botAvatar(bot.id)}
        alt=""
        width={size}
        height={size}
        unoptimized
        draggable={false}
        className="absolute inset-0 h-full w-full translate-y-[5%] scale-[1.06] drop-shadow-[0_4px_6px_rgb(0_0_0/0.25)]"
      />
    </span>
  );
}
