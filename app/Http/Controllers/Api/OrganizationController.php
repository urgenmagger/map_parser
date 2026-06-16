<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Review;
use App\Services\YandexReviewsParser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrganizationController extends Controller
{
    public function store(Request $request, YandexReviewsParser $parser)
    {
        $validated = $request->validate([
            'url' => ['required', 'string', 'url', 'max:2048'],
        ]);

        $organization = Organization::create([
            'url' => $validated['url'],
            'status' => 'parsing',
        ]);

        try {
            $data = $parser->parse($validated['url']);

            DB::transaction(function () use ($organization, $data) {
                $meta = $data['meta'] ?? [];

                $organization->update([
                    'name' => $meta['name'] ?? null,
                    'rating' => isset($meta['rating']) ? round((float) $meta['rating'], 2) : null,
                    'ratings_count' => $meta['ratingCount'] ?? null,
                    'reviews_count' => $meta['reviewsCount'] ?? null,
                    'status' => 'done',
                    'error_message' => null,
                ]);

                foreach ($data['reviews'] ?? [] as $item) {
                    Review::create([
                        'organization_id' => $organization->id,
                        'external_id' => $item['reviewId'] ?? null,
                        'author' => $item['author'] ?? null,
                        'review_date' => isset($item['date'])
                            ? date('Y-m-d', strtotime($item['date']))
                            : null,
                        'text' => $item['text'] ?? null,
                        'rating' => $item['rating'] ?? null,
                    ]);
                }
            });

            return response()->json([
                'organization_id' => $organization->id,
            ], 201);
        } catch (\Throwable $exception) {
            $organization->update([
                'status' => 'failed',
                'error_message' => $exception->getMessage(),
            ]);

            return response()->json([
                'message' => 'Не удалось получить данные организации.',
                'error' => $exception->getMessage(),
            ], 422);
        }
    }

    public function show(Organization $organization)
    {
        return response()->json([
            'organization' => $organization,
            'reviews' => $organization
                ->reviews()
                ->latest('review_date')
                ->paginate(50),
        ]);
    }
}
