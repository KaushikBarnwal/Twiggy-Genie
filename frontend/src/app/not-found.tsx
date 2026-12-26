"use client";

import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <Card maxWidth={420} width="100%" padding={8} elevation="med">
        <VStack gap={5} hAlign="center" className="text-center">
          <img
            src="/logo.svg"
            alt="Twiggy Genie"
            width={48}
            height={48}
            className="h-12 w-12 rounded-2xl shadow-sm"
          />
          <VStack gap={2} hAlign="center">
            <Badge variant="orange" label="Error 404" />
            <Heading level={1} type="display-3" justify="center">
              Page not found
            </Heading>
            <Text type="supporting" color="secondary" justify="center">
              The page you&apos;re looking for doesn&apos;t exist or may have
              moved.
            </Text>
          </VStack>
          <HStack gap={3} wrap="wrap" hAlign="center">
            <Button label="Back to Home" variant="secondary" href="/" as={Link} />
            <Button label="Try Demo" variant="primary" href="/login" as={Link} />
          </HStack>
        </VStack>
      </Card>
    </div>
  );
}
