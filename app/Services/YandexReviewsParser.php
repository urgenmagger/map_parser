<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class YandexReviewsParser
{
    public function parse(string $url): array
    {
        $parserHost = env('PARSER_HOST', 'localhost');
        $parserPort = env('PARSER_PORT', 3000);

        $response = Http::timeout(300)
            ->post("http://{$parserHost}:{$parserPort}", ['url' => $url]);

        if ($response->failed()) {
            $body = $response->json();
            throw new RuntimeException(
                $body['error'] ?? 'Parser request failed with status ' . $response->status()
            );
        }

        $data = $response->json();

        if (!is_array($data)) {
            throw new RuntimeException('Parser returned invalid JSON.');
        }

        if (empty($data['success'])) {
            throw new RuntimeException(
                $data['error'] ?? 'Parser failed for unknown reason.'
            );
        }

        if (empty($data['meta']) || !is_array($data['meta'])) {
            throw new RuntimeException('Parser response missing organization metadata.');
        }

        if (!isset($data['reviews']) || !is_array($data['reviews'])) {
            throw new RuntimeException('Parser response missing reviews.');
        }

        return $data;
    }
}
