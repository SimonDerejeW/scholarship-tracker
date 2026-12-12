import { Tag } from "@/components/board";

export function FundingIncluded() {
  return <Tag>Funding included</Tag>;
}

/** On a Private entry: only the Member who added it can see it. */
export function Private() {
  return <Tag>Private</Tag>;
}
