<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    protected $fillable = [
        'organization_id',
        'external_id',
        'author',
        'review_date',
        'text',
        'rating',
    ];

    public function organization()
    {
        return $this->belongsTo(Organization::class);
    }
}
