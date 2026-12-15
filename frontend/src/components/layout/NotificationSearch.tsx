interface NotificationSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export default function NotificationSearch({ value, onChange }: NotificationSearchProps) {
  return (
    <label className="mb-4 block max-w-xl text-sm font-semibold text-neutral-700">
      Search notifications
      <input
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder="Search your updates"
        className="mt-1 h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 font-normal outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
      />
    </label>
  );
}
